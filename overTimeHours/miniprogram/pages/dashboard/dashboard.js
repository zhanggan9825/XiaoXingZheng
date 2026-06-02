const util = require('../../utils/util')
const api = require('../../utils/api')
const calc = require('../../utils/calculate')

Page({
  data: {
    period: 'week',
    rangeLabel: '本周',
    stats: {
      totalOvertime: 0,
      avgOvertime: 0,
      longestValue: 0,
      longestDate: '-'
    },
    chartData: [],
    chartMaxHeight: 200,
    chartYMax: 4,
    noData: false,
    detailRecords: []
  },

  onLoad() {
    this.loadStats()
  },

  onShow() {
    this.loadStats()
  },

  async loadStats() {
    let params = {}
    if (this.data.period === 'week') {
      const range = util.getDateRange('week')
      params = { range: 'week', start_date: range.start, end_date: range.end }
      this.setData({ rangeLabel: '本周' })
    } else if (this.data.period === 'month') {
      const range = util.getDateRange('month')
      params = { range: 'month', start_date: range.start, end_date: range.end }
      this.setData({ rangeLabel: '本月' })
    } else if (this.data.period === 'custom') {
      params = { range: 'custom', start_date: this.data.customStart, end_date: this.data.customEnd }
      this.setData({ rangeLabel: '自定义' })
    }

    try {
      const stats = await api.getStats(params)
      const records = stats.records || []

      const hasAny = records.some(r => r.has_record !== false && (r.overtime_hours > 0 || r.start_time))

      const chartMax = Math.max(...records.map(r => r.overtime_hours || 0), 0.5)
      const yMax = Math.ceil(Math.max(chartMax, 0.5) / 0.5) * 0.5

      const chartData = records.map(r => ({
        label: util.formatDateShort(r.date),
        value: r.overtime_hours || 0,
        fullLabel: util.formatDateFull(r.date) + ' ' + (r.overtime_hours > 0 ? '+' + r.overtime_hours + 'h' : '无加班'),
        hasRecord: r.has_record !== false && !!r.start_time
      }))

      this.setData({
        stats: {
          totalOvertime: stats.total_overtime,
          avgOvertime: stats.avg_overtime,
          longestValue: stats.longest ? stats.longest.overtime_hours : 0,
          longestDate: stats.longest ? util.formatDate(stats.longest.date) : '-'
        },
        chartData,
        chartYMax: Math.min(yMax, 12),
        noData: records.length === 0,
        detailRecords: records.map(r => ({ ...r, dateFull: util.formatDateFull(r.date) }))
      })
    } catch (e) {
      console.error('loadStats error', e)
    }
  },

  switchPeriod(e) {
    const period = e.currentTarget.dataset.period
    this.setData({ period }, () => this.loadStats())
  },

  customPeriod() {
    wx.showToast({ title: '请选择起止日期', icon: 'none' })
    // In real WeChat mini program, use date picker mode
    const that = this
    wx.showModal({
      title: '自定义范围',
      content: '请输入天数（最近N天）',
      editable: true,
      placeholderText: '例如：30',
      success(res) {
        if (res.confirm && res.content) {
          const days = parseInt(res.content)
          if (days > 0) {
            const end = util.today()
            const d = new Date()
            d.setDate(d.getDate() - days + 1)
            const start = util.todayFromDate(d)
            that.setData({
              period: 'custom',
              customStart: start,
              customEnd: end
            }, () => that.loadStats())
          }
        }
      }
    })
  },

  shareReport() {
    wx.showToast({ title: '请前往导出页生成报告', icon: 'none' })
  }
})
