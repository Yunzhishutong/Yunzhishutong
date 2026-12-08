const config = require('../../config.js')
const planService = require('../../services/plan.js')
const quota = require('../../utils/quota.js')

const EXAMPLES = {
  paper: '数学 92/150。选择题错了 3 道，主要错在函数与导数；第 20 题解析几何只写了第一问；最后一道导数题时间不够空着。英语完形填空错 6 个。',
  weak: '高二，数学函数单调性和导数应用总不熟练，看到综合题不知道从哪下手；英语阅读速度慢，经常做不完。每天大概能挤出 1 小时。'
}

Page({
  data: {
    mode: 'paper',
    content: '',
    contentLength: 0,
    maxLength: config.MAX_INPUT_LENGTH,
    images: [],
    maxImages: config.MAX_IMAGES,
    placeholder: '',
    noticeText: '',
    quotaText: '',
    isReal: false,
    loading: false
  },

  onLoad() {
    this.refreshMeta()
  },

  onShow() {
    // 从结果页返回时刷新剩余次数
    this.refreshMeta()
  },

  refreshMeta() {
    const isPaper = this.data.mode === 'paper'
    const remaining = quota.remaining()
    this.setData({
      isReal: config.USE_REAL_AI,
      placeholder: isPaper
        ? '补充说明（选填）：科目、分数、哪几题错了，越具体规划越准…'
        : '说说你觉得自己哪里薄弱，比如「导数综合题不会下手」…',
      noticeText: config.USE_REAL_AI
        ? '真实模式：会调用云端模型并消耗额度'
        : '演示模式：使用本地示例数据，不调用 AI、不消耗额度',
      quotaText: config.USE_REAL_AI
        ? '今日剩余 ' + remaining + ' 次 · 相同内容当天不重复扣'
        : '演示模式不限次数，改 config.js 可切换为真实生成'
    })
  },

  onModeChange(e) {
    this.setData({
      mode: e.currentTarget.dataset.mode,
      content: '',
      contentLength: 0,
      images: []
    }, () => this.refreshMeta())
  },

  onChooseImage() {
    const left = this.data.maxImages - this.data.images.length
    if (left <= 0) return
    wx.chooseMedia({
      count: left,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const paths = res.tempFiles.map((f) => f.tempFilePath)
        this.setData({ images: this.data.images.concat(paths).slice(0, this.data.maxImages) })
      }
    })
  },

  onPreviewImage(e) {
    wx.previewImage({ current: e.currentTarget.dataset.src, urls: this.data.images })
  },

  onRemoveImage(e) {
    const images = this.data.images.slice()
    images.splice(e.currentTarget.dataset.index, 1)
    this.setData({ images: images })
  },

  onInput(e) {
    const value = e.detail.value
    this.setData({ content: value, contentLength: value.length })
  },

  onClear() {
    this.setData({ content: '', contentLength: 0 })
  },

  onFillExample() {
    const value = EXAMPLES[this.data.mode]
    this.setData({ content: value, contentLength: value.length })
  },

  async onSubmit() {
    if (this.data.loading) return
    const content = this.data.content
    const images = this.data.mode === 'paper' ? this.data.images : []
    if (!content.trim() && images.length === 0) {
      wx.showToast({ title: '请先上传照片或填写内容', icon: 'none' })
      return
    }

    this.setData({ loading: true })
    wx.showLoading({ title: images.length > 0 ? '识别照片中' : '生成中', mask: true })

    let result
    try {
      result = await planService.generatePlan(this.data.mode, content, { images: images })
    } catch (err) {
      result = { success: false, message: '生成出错，请重试' }
    }

    wx.hideLoading()
    this.setData({ loading: false })

    if (!result.success) {
      wx.showToast({ title: result.message, icon: 'none', duration: 2500 })
      this.refreshMeta()
      return
    }

    getApp().globalData.lastPlan = result
    wx.navigateTo({ url: '/pages/result/result' })
  }
})
