const config = require('../../config.js')
const planService = require('../../services/plan.js')

Page({
  data: {
    isDemo: true,
    sourceText: '',
    inputBrief: '',
    hasStructured: false,
    summary: '',
    stages: [],
    tip: '',
    rawText: '',
    footnote: '',
    loading: false,
    mode: 'paper',
    content: '',
    fileIDs: []
  },

  onLoad() {
    const result = getApp().globalData.lastPlan
    if (!result) {
      wx.redirectTo({ url: '/pages/index/index' })
      return
    }
    this.render(result)
  },

  render(result) {
    const isDemo = result.source === 'demo'
    const plan = result.plan
    const hasStructured = !!plan
    this.setData({
      isDemo: isDemo,
      sourceText: isDemo ? '演示数据 · 未调用 AI' : 'AI 生成',
      inputBrief: result.inputBrief || '—',
      hasStructured: hasStructured,
      summary: hasStructured ? (plan.summary || '') : '',
      stages: hasStructured ? (plan.stages || []) : [],
      tip: hasStructured ? (plan.tip || '') : '',
      rawText: result.rawText || '',
      mode: result.mode || 'paper',
      content: result.content || '',
      fileIDs: result.fileIDs || [],
      footnote: isDemo
        ? '这是本地示例数据，用于跑通界面与流程。'
        : '内容由 AI 生成，仅供学习规划参考，请结合实际情况调整。'
    })
  },

  onBack() {
    wx.navigateBack()
  },

  async onRegenerate() {
    if (this.data.loading) return

    // 真实模式下重新生成要花一次额度，先二次确认
    if (config.USE_REAL_AI) {
      const confirmed = await new Promise(function (resolve) {
        wx.showModal({
          title: '会消耗一次生成额度',
          content: '重新生成会调用云端模型并计入今日次数，确定继续吗？',
          confirmText: '继续',
          success: function (res) { resolve(res.confirm) },
          fail: function () { resolve(false) }
        })
      })
      if (!confirmed) return
    }

    this.setData({ loading: true })
    wx.showLoading({ title: '生成中', mask: true })

    let result
    try {
      result = await planService.generatePlan(this.data.mode, this.data.content, {
        fileIDs: this.data.fileIDs,
        forceRefresh: true
      })
    } catch (err) {
      result = { success: false, message: '生成出错，请重试' }
    }

    wx.hideLoading()
    this.setData({ loading: false })

    if (!result.success) {
      wx.showToast({ title: result.message, icon: 'none', duration: 2500 })
      return
    }

    getApp().globalData.lastPlan = result
    this.render(result)
    wx.showToast({ title: '已更新', icon: 'success', duration: 1200 })
  }
})
