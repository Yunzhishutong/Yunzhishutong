const config = require('./config.js')

App({
  onLaunch() {
    // 演示模式下完全不初始化云开发，导入项目即可跑，不需要任何云端配置
    if (config.USE_REAL_AI && config.CLOUD_ENV_ID) {
      try {
        wx.cloud.init({ env: config.CLOUD_ENV_ID, traceUser: false })
      } catch (err) {
        console.warn('[提分规划] 云开发初始化失败，请检查环境 ID', err)
      }
    }
  },

  // 页面间传递生成结果，避免把大对象拼进 URL
  globalData: {
    lastPlan: null
  }
})
