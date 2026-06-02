const util = require('../../utils/util')
const api = require('../../utils/api')
const calc = require('../../utils/calculate')

Page({
  data: {
    currentDate: util.today(),
    dateLabel: '',
    dateWeekday: '',
    form: {
      startTime: '',
      endTime: '',
      lunchDuration: 1.5,
      lunchEnabled: true,
      note: ''
    },
    result: {
      workHours: 0,
      overtime: 0
    },
    presets: [
      { label: '09:00 上班', time: '09:00', type: 'start' },
      { label: '09:30 上班', time: '09:30', type: 'start' },
      { label: '10:00 上班', time: '10:00', type: 'start' },
      { label: '18:00 下班', time: '18:00', type: 'end' },
      { label: '18:30 下班', time: '18:30', type: 'end' },
      { label: '19:00 下班', time: '19:00', type: 'end' }
    ],
    history: [],
    isLateNight: false,
    showOverWarning: false,
    pendingSave: null,
    editingId: null
  },

  onLoad() {
    this.checkLateNight()
    this.updateDateDisplay()
    this.loadRecord()
    this.loadHistory()
  },

  onShow() {
    this.loadHistory()
  },

  checkLateNight() {
    const h = new Date().getHours()
    if (h >= 22 || h < 6) {
      this.setData({ isLateNight: true })
    }
  },

  updateDateDisplay() {
    const d = this.data.currentDate
    const today = util.today()
    let label
    if (d === today) {
      label = '📅 今天 · ' + util.formatDate(d)
    } else {
      label = '📅 ' + util.formatDate(d)
    }
    const weekday = util.getWeekDay(d)
    this.setData({
      dateLabel: label,
      dateWeekday: weekday,
      dateFullLabel: util.formatDateFull(d)
    })
  },

  prevDay() {
    const d = new Date(this.data.currentDate)
    d.setDate(d.getDate() - 1)
    this.setData({ currentDate: util.todayFromDate(d) }, () => {
      this.updateDateDisplay()
      this.loadRecord()
    })
  },

  nextDay() {
    const d = new Date(this.data.currentDate)
    d.setDate(d.getDate() + 1)
    this.setData({ currentDate: util.todayFromDate(d) }, () => {
      this.updateDateDisplay()
      this.loadRecord()
    })
  },

  selectDate() {
    wx.showToast({ title: '日期切换请使用左右箭头', icon: 'none' })
  },

  async loadRecord() {
    try {
      const record = await api.getRecords({ date: this.data.currentDate })
      if (record) {
        this.setData({
          form: {
            startTime: record.start_time,
            endTime: record.end_time,
            lunchDuration: record.lunch_duration,
            lunchEnabled: !!record.lunch_enabled,
            note: record.note || ''
          },
          editingId: record.id,
          result: {
            workHours: record.work_hours,
            overtime: record.overtime_hours
          }
        })
      } else {
        this.setData({
          form: { startTime: '', endTime: '', lunchDuration: 1.5, lunchEnabled: true, note: '' },
          editingId: null,
          result: { workHours: 0, overtime: 0 }
        })
      }
    } catch (e) {
      console.error('loadRecord error', e)
    }
  },

  async loadHistory() {
    try {
      const records = await api.getRecords({ start_date: '2000-01-01', end_date: util.today() })
      this.setData({
        history: records.map(r => ({
          ...r,
          expanded: false,
          dateDisplay: util.formatDateShort(r.date) + ' ' + util.getWeekDay(r.date)
        }))
      })
    } catch (e) {
      console.error('loadHistory error', e)
    }
  },

  onStartTimeChange(e) {
    this.setData({ 'form.startTime': e.detail.value }, () => this.recalculate())
  },

  onEndTimeChange(e) {
    this.setData({ 'form.endTime': e.detail.value }, () => this.recalculate())
  },

  quickPreset(e) {
    const { time, type } = e.currentTarget.dataset
    const key = type === 'start' ? 'startTime' : 'endTime'
    this.setData({
      [`form.${key}`]: time
    }, () => this.recalculate())
  },

  async recalculate() {
    const { startTime, endTime, lunchDuration, lunchEnabled } = this.data.form
    if (!startTime || !endTime) return

    try {
      const res = await api.calculate({
        start_time: startTime,
        end_time: endTime,
        lunch_duration: lunchDuration,
        lunch_enabled: lunchEnabled ? 1 : 0
      })
      this.setData({ result: res })

      // 检查是否超过12小时加班
      if (res.overtime > 12) {
        this.setData({ showOverWarning: true })
      }
    } catch (e) {
      // 离线回退到本地计算
      const app = getApp()
      const settings = app.globalData.settings
      const result = calc.calcWorkAndOvertime(startTime, endTime, lunchDuration, lunchEnabled, settings)
      this.setData({ result })
      if (result.overtime > 12) {
        this.setData({ showOverWarning: true })
      }
    }
  },

  setLunch(e) {
    const val = parseFloat(e.currentTarget.dataset.val)
    this.setData({ 'form.lunchDuration': val }, () => this.recalculate())
  },

  customLunch() {
    wx.showActionSheet({
      itemList: ['0.5小时', '1小时', '1.5小时', '2小时', '2.5小时', '3小时'],
      success: (res) => {
        const vals = [0.5, 1, 1.5, 2, 2.5, 3]
        this.setData({ 'form.lunchDuration': vals[res.tapIndex] }, () => this.recalculate())
      }
    })
  },

  toggleLunch() {
    this.setData({ 'form.lunchEnabled': !this.data.form.lunchEnabled }, () => this.recalculate())
  },

  onNoteInput(e) {
    this.setData({ 'form.note': e.detail.value })
  },

  dismissWarning() {
    this.setData({ showOverWarning: false, pendingSave: null })
  },

  confirmOverWarning() {
    this.setData({ showOverWarning: false })
    this.doSave()
  },

  async saveRecord() {
    if (this.data.result.overtime > 12 && this.data.showOverWarning === false) {
      this.setData({ showOverWarning: true, pendingSave: 'save' })
      return
    }
    this.doSave()
  },

  async doSave() {
    const { currentDate, form, editingId } = this.data
    const data = {
      date: currentDate,
      start_time: form.startTime,
      end_time: form.endTime,
      lunch_duration: form.lunchDuration,
      lunch_enabled: form.lunchEnabled ? 1 : 0,
      note: form.note
    }
    try {
      if (editingId) {
        await api.createRecord(data) // upsert
      } else {
        await api.createRecord(data)
      }
      wx.showToast({ title: '保存成功', icon: 'success' })
      this.loadHistory()
      this.loadRecord()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'error' })
    }
  },

  toggleHistory(e) {
    const idx = e.currentTarget.dataset.index
    const key = `history[${idx}].expanded`
    this.setData({ [key]: !this.data.history[idx].expanded })
  },

  editRecord(e) {
    const id = e.currentTarget.dataset.id
    const record = this.data.history.find(r => r.id === id)
    if (record) {
      this.setData({
        currentDate: record.date,
        form: {
          startTime: record.start_time,
          endTime: record.end_time,
          lunchDuration: record.lunch_duration,
          lunchEnabled: !!record.lunch_enabled,
          note: record.note || ''
        },
        editingId: record.id,
        result: { workHours: record.work_hours, overtime: record.overtime_hours }
      }, () => {
        this.updateDateDisplay()
        wx.pageScrollTo({ scrollTop: 0 })
      })
    }
  },

  async deleteRecord(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条记录吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.deleteRecord(id)
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadHistory()
            if (this.data.editingId === id) {
              this.setData({
                form: { startTime: '', endTime: '', lunchDuration: 1.5, lunchEnabled: true, note: '' },
                editingId: null,
                result: { workHours: 0, overtime: 0 }
              })
            }
          } catch (e) {
            wx.showToast({ title: '删除失败', icon: 'error' })
          }
        }
      }
    })
  }
})
