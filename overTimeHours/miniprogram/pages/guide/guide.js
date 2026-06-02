Page({
  data: {
    current: 0,
    pages: [
      {
        icon: '⏰',
        title: '快速打卡',
        desc: '选择日期，点击上班/下班时间，一键保存。支持预设时间、自定义午休扣除，3秒完成一次记录。'
      },
      {
        icon: '📊',
        title: '智能统计',
        desc: '周/月视图柱状图展示加班趋势，总加班时长、日均、最长单日一目了然。支持自定义范围查看。'
      },
      {
        icon: '📤',
        title: '一键导出',
        desc: '生成商务风格报告图片，可保存到相册或分享好友。支持导出Excel/CSV，敏感数据可一键隐藏。'
      }
    ]
  },

  onSwiperChange(e) {
    this.setData({ current: e.detail.current })
  },

  nextPage() {
    if (this.data.current < 2) {
      this.setData({ current: this.data.current + 1 })
    } else {
      this.finishGuide()
    }
  },

  skipGuide() {
    this.finishGuide()
  },

  finishGuide() {
    wx.setStorage({ key: 'guide_done', data: true })
    wx.redirectTo({ url: '/pages/settings/settings' })
  }
})
