const config = require('../config.js')
const quota = require('../utils/quota.js')
const prompt = require('../utils/prompt.js')
const mock = require('./mock.js')

function fail(message) {
  return { success: false, message: message }
}

// 本地临时图片上传到云存储，返回 fileID 列表
async function uploadImages(paths) {
  const fileIDs = []
  for (let i = 0; i < paths.length; i++) {
    const ext = (paths[i].match(/\.(\w+)$/) || [])[1] || 'jpg'
    const res = await wx.cloud.uploadFile({
      cloudPath: 'plan-images/' + Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext,
      filePath: paths[i]
    })
    fileIDs.push(res.fileID)
  }
  return fileIDs
}

/**
 * 唯一的数据入口：两个页面都只调这个方法，不直接碰云函数
 * 页面改样式的人不需要读这个文件，接模型的人只需要读这个文件
 *
 * @param {string} mode    'paper' 贴试卷 | 'weak' 说薄弱点
 * @param {string} content 用户输入的文本（有图片时可以为空）
 * @param {object} options {
 *   images: 本地临时图片路径，会先上传到云存储
 *   fileIDs: 已上传过的图片（重新生成时复用，不再重复上传）
 *   forceRefresh: true 绕过缓存重新生成
 * }
 */
async function generatePlan(mode, content, options) {
  const opts = options || {}
  const text = (content || '').trim()
  const images = opts.images || []
  const imageCount = images.length || (opts.fileIDs || []).length

  if (!text && imageCount === 0) return fail('请先上传照片或填写内容')
  if (text.length > config.MAX_INPUT_LENGTH) {
    return fail('内容超过 ' + config.MAX_INPUT_LENGTH + ' 字，请精简后再试')
  }
  if (imageCount > config.MAX_IMAGES) {
    return fail('最多上传 ' + config.MAX_IMAGES + ' 张图片')
  }
  if (quota.remaining() === 0) {
    return fail('今天的生成次数已用完（每天 ' + config.DAILY_CALL_LIMIT + ' 次），明天再试')
  }

  const inputBrief = text ? text.split('\n')[0].slice(0, 30) : '试卷照片 ' + imageCount + ' 张'

  // 带图片的请求不走缓存：同一段文字配不同照片，结果不应复用
  const useCache = config.CACHE_ENABLED && imageCount === 0
  const key = quota.cacheKey(mode, text)
  if (useCache && !opts.forceRefresh) {
    const cached = quota.getCache(key)
    if (cached) return cached
  }

  // 演示模式：零 AI 调用、不上传图片，导入项目即可完整跑通流程
  if (!config.USE_REAL_AI) {
    const demo = mock.buildDemoPlan(mode, text, inputBrief)
    if (useCache) quota.setCache(key, demo)
    return demo
  }

  if (!config.CLOUD_ENV_ID) {
    return fail('尚未配置云开发环境 ID，请查看 README 的「接真实 AI」')
  }

  let fileIDs = opts.fileIDs || []
  if (images.length > 0) {
    try {
      fileIDs = await uploadImages(images)
    } catch (err) {
      console.error('[提分规划] 图片上传失败', err)
      return fail('图片上传失败，本次未计入次数，请重试')
    }
  }

  try {
    const res = await wx.cloud.callFunction({
      name: config.AI_FUNCTION_NAME,
      data: {
        mode: mode,
        content: text,
        fileIDs: fileIDs
      }
    })

    const payload = res && res.result
    if (!payload || !payload.success) {
      return fail((payload && payload.message) || '生成失败，请稍后重试')
    }

    quota.consume()
    const parsed = prompt.parsePlan(payload.text)
    const result = {
      success: true,
      source: 'ai',
      mode: mode,
      content: text,
      fileIDs: fileIDs,
      inputBrief: inputBrief,
      plan: parsed,
      rawText: parsed ? '' : payload.text,
      usage: payload.usage || null
    }
    if (useCache) quota.setCache(key, result)
    return result
  } catch (err) {
    console.error('[提分规划] 云函数调用失败', err)
    return fail('网络或服务异常，本次未计入次数，请稍后重试')
  }
}

module.exports = { generatePlan }
