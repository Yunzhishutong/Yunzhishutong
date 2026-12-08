const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, timeout: 60000 })

// 整个项目每天的调用硬上限：即使前端被改坏或被绕过，也不会把额度跑穿
const DAILY_GLOBAL_LIMIT = 200
const MAX_INPUT_LENGTH = 1500
const MAX_IMAGES = 3
// hy4-flash 支持图片理解；换模型时确认控制台已开通且支持图片输入
const MODEL_NAME = 'hy4-flash'
const COLLECTION = 'ai_usage'

// 提示词只放在云端：前端只传用户输入，改不了系统提示词，云函数也就不会被当成通用模型接口
const SYSTEM_PROMPT = [
  '你是一位中学学习规划老师。根据用户提供的试卷照片、错题内容或自述的薄弱环节，给出一份具体、可执行的提分规划。',
  '如果有照片，先识别照片里的科目、题型、得分和错题，再据此诊断；照片看不清时在 summary 里说明，并尽量根据能识别的部分给建议。',
  '只输出一个 JSON 对象，不要 Markdown 代码块，不要任何解释文字。',
  'JSON 格式：{"summary":"一句话诊断","stages":[{"title":"阶段名","focus":"本阶段重点","actions":["具体动作","具体动作"]}],"tip":"一句提醒"}',
  '要求：stages 恰好 3 个，每个 actions 2 到 3 条，全文总字数不超过 400 字，动作具体到当天就能执行。',
  '不要输出与学习规划无关的内容。'
].join('\n')

function today() {
  const d = new Date()
  const m = d.getMonth() + 1
  const day = d.getDate()
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day)
}

// 云存储 fileID 换成模型能访问的临时 HTTPS 链接
async function toImageUrls(fileIDs) {
  if (fileIDs.length === 0) return []
  const res = await cloud.getTempFileURL({
    fileList: fileIDs.map(function (id) { return { fileID: id, maxAge: 600 } })
  })
  return res.fileList
    .filter(function (f) { return f.status === 0 && f.tempFileURL })
    .map(function (f) { return f.tempFileURL })
}

function buildMessages(mode, content, imageUrls) {
  const label = mode === 'paper' ? '以下是一份考试试卷或错题情况' : '以下是学生自述的薄弱环节'
  let text = label + '：\n' + (content || '（未填写文字说明）')
  if (imageUrls.length === 0) {
    return [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: text }
    ]
  }

  text += '\n另附试卷/错题照片 ' + imageUrls.length + ' 张，请结合照片内容分析。'
  const userContent = [{ type: 'text', text: text }]
  imageUrls.forEach(function (url) {
    userContent.push({ type: 'image_url', image_url: { url: url } })
  })
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userContent }
  ]
}

exports.main = async (event) => {
  const data = event || {}
  const mode = data.mode === 'weak' ? 'weak' : 'paper'
  const content = String(data.content || '').trim()
  const fileIDs = Array.isArray(data.fileIDs)
    ? data.fileIDs.filter(function (id) { return typeof id === 'string' && id.indexOf('cloud://') === 0 })
    : []

  if (!content && fileIDs.length === 0) return { success: false, message: '内容为空' }
  if (content.length > MAX_INPUT_LENGTH) return { success: false, message: '内容过长' }
  if (fileIDs.length > MAX_IMAGES) return { success: false, message: '最多上传 ' + MAX_IMAGES + ' 张图片' }

  const db = cloud.database()
  const _ = db.command
  const usageCol = db.collection(COLLECTION)
  const date = today()

  // 读当日用量；集合不存在时由云函数自动创建，不需要手工在控制台建
  let used = 0
  let hasRecord = false
  try {
    const snap = await usageCol.doc(date).get()
    used = snap && snap.data ? snap.data.count : 0
    hasRecord = !!(snap && snap.data)
  } catch (err) {
    try {
      await db.createCollection(COLLECTION)
      console.log('[generatePlan] 已自动创建集合', COLLECTION)
    } catch (e) {
      // 集合已存在或当前环境不允许自动创建，忽略；下方计数写入会再兜底
    }
  }

  if (used >= DAILY_GLOBAL_LIMIT) {
    return { success: false, message: '今日服务额度已用完，请明天再试' }
  }

  let imageUrls = []
  try {
    imageUrls = await toImageUrls(fileIDs)
  } catch (err) {
    console.error('[generatePlan] 获取图片链接失败', err)
  }
  if (fileIDs.length > 0 && imageUrls.length === 0) {
    return { success: false, message: '图片读取失败，请重新上传' }
  }

  try {
    // cloud.ai() 使用云开发环境内的模型额度，前端不需要任何密钥
    const ai = cloud.ai()
    const model = ai.createModel('cloudbase')
    const result = await model.generateText({
      model: MODEL_NAME,
      messages: buildMessages(mode, content, imageUrls)
    })

    if (!result || !result.text) {
      return { success: false, message: '模型未返回内容' }
    }

    // 计数 +1；数据库出错也不影响本次生成，只是少一层全局限流
    try {
      if (hasRecord) {
        await usageCol.doc(date).update({ data: { count: _.inc(1) } })
      } else {
        await usageCol.add({ data: { _id: date, count: 1 } })
      }
    } catch (e) {
      console.warn('[generatePlan] 用量计数写入失败，本次未计入全局限流', e)
    }

    return {
      success: true,
      text: result.text,
      usage: result.usage || null
    }
  } catch (err) {
    console.error('[generatePlan] 调用失败', err)
    return {
      success: false,
      message: '模型调用失败：' + (err && err.message ? err.message : '未知错误')
    }
  }
}
