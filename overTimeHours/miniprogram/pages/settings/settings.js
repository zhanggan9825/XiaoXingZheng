const api = require('../../utils/api')
const calc = require('../../utils/calculate')

Page({
  data: {
    settings: {
      standard_hours: 8,
      overtime_threshold: 0.5,
      rounding_rule: 'minute',
      lunch_default: 1.5,
      lunch_enabled: 1
    },
    previewWorkHours: 0,
    previewOvertime: 0
  },

  onLoad() {
    this.loadSettings()
  },

  onShow() {
    this.loadSettings()
  },

  async loadSettings() {
    try {
      const settings = await api.getSettings()
      this.setData({ settings }, () => this.updatePreview())
    } catch (e) {
      console.error('loadSettings error', e)
    }
  },

  async saveSettings(updated) {
    try {
      const settings = await api.updateSettings(updated)
      this.setData({ settings }, () => this.updatePreview())
      const app = getApp()
      app.globalData.settings = settings
    } catch (e) {
      console.error('saveSettings error', e)
    }
  },

  updatePreview() {
    const s = this.data.settings
    const result = calc.calcWorkAndOvertime('09:00', '18:30', s.lunch_default, !!s.lunch_enabled, s)
    this.setData({
      previewWorkHours: result.workHours,
      previewOvertime: result.rawOvertime
    })
  },

  editStandardHours() {
    const that = this
    wx.showActionSheet({
      itemList: ['7小时', '7.5小时', '8小时', '8.5小时', '9小时'],
      success(res) {
        const vals = [7, 7.5, 8, 8.5, 9]
        that.saveSettings({ standard_hours: vals[res.tapIndex] })
      }
    })
  },

  editThreshold() {
    const that = this
    wx.showActionSheet({
      itemList: ['0小时（无阈值）', '0.5小时', '1小时', '1.5小时', '2小时'],
      success(res) {
        const vals = [0, 0.5, 1, 1.5, 2]
        that.saveSettings({ overtime_threshold: vals[res.tapIndex] })
      }
    })
  },

  setRounding(e) {
    const rule = e.currentTarget.dataset.rule
    this.saveSettings({ rounding_rule: rule })
  },

  toggleLunchDefault(e) {
    this.saveSettings({ lunch_enabled: e.detail.value ? 1 : 0 })
  },

  editLunchDefault() {
    const that = this
    wx.showActionSheet({
      itemList: ['0.5小时', '1小时', '1.5小时', '2小时', '2.5小时', '3小时'],
      success(res) {
        const vals = [0.5, 1, 1.5, 2, 2.5, 3]
        that.saveSettings({ lunch_default: vals[res.tapIndex] })
      }
    })
  }
})
