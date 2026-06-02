const util = require('../../utils/util')
const api = require('../../utils/api')
const calc = require('../../utils/calculate')

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

Page({
  data: {
    hideSensitive: false,
    reportPeriod: 'week',
    reportData: null,
    canvasWidth: 375,
    canvasHeight: 500
  },

  onLoad() {
    this.loadReportData()
  },

  onShow() {
    this.loadReportData()
  },

  async loadReportData() {
    let params = {}
    if (this.data.reportPeriod === 'week') {
      const range = util.getDateRange('week')
      params = { range: 'week', start_date: range.start, end_date: range.end }
    } else if (this.data.reportPeriod === 'month') {
      const range = util.getDateRange('month')
      params = { range: 'month', start_date: range.start, end_date: range.end }
    }

    try {
      const stats = await api.getStats(params)
      this.setData({ reportData: stats }, () => this.drawReport())
    } catch (e) {
      console.error('loadReportData error', e)
    }
  },

  async drawReport() {
    const stats = this.data.reportData
    if (!stats) return

    const ctx = wx.createCanvasContext('reportCanvas')
    const w = this.data.canvasWidth
    const h = this.data.canvasHeight
    const dpr = 2

    ctx.scale(dpr, dpr)

    // 背景渐变
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#2C3E50')
    gradient.addColorStop(1, '#1A252F')
    ctx.setFillStyle(gradient)
    ctx.fillRect(0, 0, w, h)

    // 标题
    ctx.setFillStyle('#FFFFFF')
    ctx.setFontSize(24)
    ctx.setFontWeight('bold')
    ctx.setTextAlign('center')
    ctx.fillText('加班报告', w / 2, 48)

    // 日期范围
    ctx.setFontSize(14)
    ctx.setFontWeight('normal')
    ctx.fillText(stats.start_date + ' ~ ' + stats.end_date, w / 2, 72)

    // 总加班
    ctx.setFontSize(48)
    ctx.setFontWeight('bold')
    ctx.fillText(stats.total_overtime + 'h', w / 2, 140)

    // 日均
    ctx.setFontSize(16)
    ctx.setFontWeight('normal')
    ctx.fillText('日均加班: ' + stats.avg_overtime + 'h', w / 2, 170)

    // 柱状图（简化）
    const records = stats.records || []
    const chartY = 200
    const chartH = 200
    const barW = Math.max(10, Math.min(30, (w - 80) / Math.max(records.length, 1) - 4))
    const maxVal = Math.max(...records.map(r => r.overtime_hours || 0), 0.5)
    const yMax = Math.min(Math.ceil(maxVal), 12)

    // Y轴参考线
    ctx.setStrokeStyle('rgba(255,255,255,0.15)')
    ctx.setLineWidth(1)
    ctx.setLineDash([4, 4])
    for (let i = 0; i <= 4; i++) {
      const y = chartY + chartH - (chartH * i / 4)
      ctx.beginPath()
      ctx.moveTo(40, y)
      ctx.lineTo(w - 20, y)
      ctx.stroke()
      ctx.setFillStyle('rgba(255,255,255,0.5)')
      ctx.setFontSize(11)
      ctx.setLineDash([])
      ctx.fillText((yMax * i / 4).toFixed(1), 5, y + 4)
      ctx.setLineDash([4, 4])
    }
    ctx.setLineDash([])

    // 柱体
    const startX = 50
    const spacing = (w - 80) / records.length

    records.forEach((r, i) => {
      const x = startX + i * spacing
      const barH = chartH * (r.overtime_hours || 0) / yMax
      const color = calc.overtimeColor(r.overtime_hours || 0)

      ctx.setFillStyle(color)
      ctx.beginPath()
      const barX = x + (spacing - barW) / 2
      const barTop = chartY + chartH - barH
      roundRect(ctx, barX, barTop, barW, barH, 4)
      ctx.fill()

      // 值
      if (r.overtime_hours > 0) {
        ctx.setFillStyle('#FFFFFF')
        ctx.setFontSize(11)
        ctx.setFontWeight('bold')
        ctx.setTextAlign('center')
        ctx.fillText(r.overtime_hours + 'h', x + spacing / 2, barTop - 4)
      }

      // 日期标签
      ctx.setFillStyle('rgba(255,255,255,0.6)')
      ctx.setFontSize(10)
      ctx.setFontWeight('normal')
      ctx.setTextAlign('center')
      const label = util.formatDateShort(r.date)
      ctx.fillText(label, x + spacing / 2, chartY + chartH + 16)
    })

    // 底部公司名
    ctx.setFillStyle('rgba(255,255,255,0.3)')
    ctx.setFontSize(12)
    ctx.setTextAlign('center')
    ctx.fillText('加班时长计算器', w / 2, h - 24)

    ctx.draw()
  },

  toggleSensitive(e) {
    this.setData({ hideSensitive: e.detail.value }, () => this.drawReport())
  },

  setReportPeriod(e) {
    const period = e.currentTarget.dataset.period
    this.setData({ reportPeriod: period }, () => this.loadReportData())
  },

  saveImage() {
    const that = this
    wx.canvasToTempFilePath({
      canvasId: 'reportCanvas',
      success(res) {
        wx.saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success() {
            wx.showToast({ title: '已保存到相册', icon: 'success' })
          },
          fail() {
            wx.showToast({ title: '保存失败，请授权相册权限', icon: 'none' })
          }
        })
      },
      fail() {
        wx.showToast({ title: '生成图片失败', icon: 'error' })
      }
    })
  },

  exportCSV() {
    const stats = this.data.reportData
    if (!stats || !stats.records) return

    let csv = '日期,星期,上班时间,下班时间,午休(h),工作时长(h),加班时长(h),备注\n'
    stats.records.forEach(r => {
      const weekday = util.getWeekDay(r.date)
      csv += `${r.date},${weekday},${r.start_time || ''},${r.end_time || ''},${r.lunch_duration},${r.work_hours},${r.overtime_hours},${r.note || ''}\n`
    })

    const fs = wx.getFileSystemManager()
    const filePath = wx.env.USER_DATA_PATH + '/加班报告_' + util.today() + '.csv'
    fs.writeFile({
      filePath,
      data: '\uFEFF' + csv,
      encoding: 'utf8',
      success() {
        wx.shareFileMessage({
          filePath,
          fileName: '加班报告_' + util.today() + '.csv',
          success() {
            wx.showToast({ title: '分享成功', icon: 'success' })
          },
          fail() {
            wx.showToast({ title: '分享失败', icon: 'error' })
          }
        })
      },
      fail() {
        wx.showToast({ title: '导出失败', icon: 'error' })
      }
    })
  }
})
