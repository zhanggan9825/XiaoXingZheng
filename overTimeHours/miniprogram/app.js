App({
  globalData: {
    settings: null,
    apiBase: 'http://localhost:5000/api'
  },
  onLaunch() {
    const that = this
    wx.getStorage({
      key: 'guide_done',
      success(res) {
        if (!res.data) {
          wx.redirectTo({ url: '/pages/guide/guide' })
        }
      },
      fail() {
        wx.redirectTo({ url: '/pages/guide/guide' })
      }
    })
    this.loadSettings()
  },
  loadSettings() {
    const that = this
    wx.request({
      url: this.globalData.apiBase + '/settings',
      success(res) {
        that.globalData.settings = res.data
      }
    })
  }
})
