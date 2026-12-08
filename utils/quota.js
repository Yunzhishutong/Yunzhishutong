const config = require('../config.js')

const QUOTA_KEY = 'plan_quota_v1'
const CACHE_KEY = 'plan_cache_v1'

function today() {
  const d = new Date()
  const m = d.getMonth() + 1
  const day = d.getDate()
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day)
}

function getQuota() {
  const saved = wx.getStorageSync(QUOTA_KEY)
  if (!saved || saved.date !== today()) {
    return { date: today(), used: 0 }
  }
  return saved
}

// -1 表示演示模式不计数
function remaining() {
  if (!config.USE_REAL_AI) return -1
  return Math.max(0, config.DAILY_CALL_LIMIT - getQuota().used)
}

// 只在真实调用成功后扣次数；失败不扣，由云函数的全局上限兜底
function consume() {
  if (!config.USE_REAL_AI) return
  const q = getQuota()
  q.used += 1
  wx.setStorageSync(QUOTA_KEY, q)
}

function simpleHash(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0
  }
  return String(h)
}

function cacheKey(mode, content) {
  return mode + '_' + simpleHash(content.trim())
}

function getCache(key) {
  const all = wx.getStorageSync(CACHE_KEY) || {}
  const item = all[key]
  if (!item || item.date !== today()) return null
  return item.value
}

function setCache(key, value) {
  const all = wx.getStorageSync(CACHE_KEY) || {}
  all[key] = { date: today(), value: value }
  const keys = Object.keys(all)
  if (keys.length > 10) delete all[keys[0]]
  wx.setStorageSync(CACHE_KEY, all)
}

module.exports = { remaining, consume, cacheKey, getCache, setCache }
