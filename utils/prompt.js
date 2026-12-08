// 提示词在云函数 cloudfunctions/generatePlan/index.js 的 SYSTEM_PROMPT 里，前端只负责解析结果

// 模型偶尔会包一层 ```json 代码块，这里做稳健解析；失败返回 null，由结果页降级展示原文
function parsePlan(text) {
  if (!text) return null
  let cleaned = String(text).trim()
  cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    const obj = JSON.parse(cleaned)
    if (!obj || !Array.isArray(obj.stages) || obj.stages.length === 0) return null
    return obj
  } catch (err) {
    return null
  }
}

module.exports = { parsePlan }
