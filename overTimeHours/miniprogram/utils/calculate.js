const util = require('./util')

function calcWorkAndOvertime(startTime, endTime, lunchDuration, lunchEnabled, settings) {
  const startMin = util.timeToMinutes(startTime)
  let endMin = util.timeToMinutes(endTime)
  if (endMin <= startMin) endMin += 24 * 60

  let totalMin = endMin - startMin
  if (lunchEnabled) totalMin -= lunchDuration * 60

  const workHours = totalMin / 60
  let rawOvertime = Math.max(workHours - (settings ? settings.standard_hours : 8), 0)
  const threshold = settings ? settings.overtime_threshold : 0.5
  const rule = settings ? settings.rounding_rule : 'minute'

  if (rule === 'half_hour') {
    rawOvertime = Math.ceil(rawOvertime * 2) / 2
  }

  const overtime = threshold > 0 ? Math.max(rawOvertime - threshold, 0) : rawOvertime
  return {
    workHours: Math.round(workHours * 100) / 100,
    overtime: Math.round(overtime * 100) / 100,
    rawOvertime: Math.round(rawOvertime * 100) / 100
  }
}

function overtimeColor(hours) {
  if (hours <= 0) return '#27AE60'
  if (hours <= 1) return '#F1C40F'
  if (hours <= 3) return '#F39C12'
  if (hours <= 5) return '#E67E22'
  return '#E74C3C'
}

module.exports = { calcWorkAndOvertime, overtimeColor }
