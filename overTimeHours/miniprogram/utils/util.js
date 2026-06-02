const WEEK_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function formatDate(date) {
  const d = new Date(date)
  const m = d.getMonth() + 1
  const day = d.getDate()
  return `${m}月${day}日`
}

function formatDateFull(date) {
  const d = new Date(date)
  const m = d.getMonth() + 1
  const day = d.getDate()
  const w = WEEK_NAMES[d.getDay()]
  return `${m}月${day}日 ${w}`
}

function formatDateShort(date) {
  const d = new Date(date)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function getWeekDay(date) {
  return WEEK_NAMES[new Date(date).getDay()]
}

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function todayFromDate(date) {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function minutesToTime(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function getDateRange(type) {
  const now = new Date()
  const end = today()
  let start
  if (type === 'week') {
    const day = now.getDay()
    const diff = day === 0 ? 6 : day - 1
    const monday = new Date(now)
    monday.setDate(now.getDate() - diff)
    start = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
  } else if (type === 'month') {
    start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  }
  return { start, end }
}

module.exports = {
  formatDate, formatDateFull, formatDateShort, getWeekDay,
  today, todayFromDate, timeToMinutes, minutesToTime, getDateRange, WEEK_NAMES
}
