const app = getApp()

function request(url, method = 'GET', data = {}) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: app.globalData.apiBase + url,
      method,
      data,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
        } else {
          reject(res)
        }
      },
      fail: reject
    })
  })
}

function getRecords(params = {}) {
  return request('/records', 'GET', params)
}

function createRecord(data) {
  return request('/records', 'POST', data)
}

function updateRecord(id, data) {
  return request('/records/' + id, 'PUT', data)
}

function deleteRecord(id) {
  return request('/records/' + id, 'DELETE')
}

function getStats(params = {}) {
  return request('/stats', 'GET', params)
}

function getSettings() {
  return request('/settings', 'GET')
}

function updateSettings(data) {
  return request('/settings', 'PUT', data)
}

function calculate(data) {
  return request('/calculate', 'POST', data)
}

module.exports = {
  getRecords, createRecord, updateRecord, deleteRecord,
  getStats, getSettings, updateSettings, calculate
}
