Component({
  properties: {
    dataSet: {
      type: Array,
      value: [],
      observer: 'render'
    },
    maxHeight: {
      type: Number,
      value: 200
    },
    yMax: {
      type: Number,
      value: 4
    },
    unit: {
      type: String,
      value: 'h'
    },
    noData: {
      type: Boolean,
      value: false
    }
  },

  data: {
    bars: [],
    yLabels: [],
    gridLines: []
  },

  methods: {
    render() {
      const { dataSet, yMax } = this.properties
      if (!dataSet || dataSet.length === 0) return

      const values = dataSet.map(d => d.value)
      const maxVal = Math.max(...values, 0.1)
      const effectiveMax = Math.min(Math.max(maxVal, yMax), 12)

      const steps = 4
      const step = effectiveMax / steps
      const yLabels = []
      const gridLines = []
      for (let i = 0; i <= steps; i++) {
        const val = (step * i).toFixed(1)
        yLabels.push(val)
        gridLines.push(i / steps)
      }

      const bars = dataSet.map((item, idx) => {
        const heightPct = item.value > 0 ? Math.min(item.value / effectiveMax, 1) * 100 : 0
        const color = this.overtimeColor(item.value)
        return {
          label: item.label,
          value: item.value,
          heightPct,
          color,
          fullLabel: item.fullLabel || '',
          hasRecord: item.hasRecord,
          index: idx
        }
      })

      this.setData({ bars, yLabels, gridLines })
    },

    overtimeColor(hours) {
      if (hours <= 0) return 'rgba(39, 174, 96, 0.3)' // 绿透明
      if (hours <= 1) return '#27AE60'
      if (hours <= 2) return '#F1C40F'
      if (hours <= 4) return '#F39C12'
      if (hours <= 8) return '#E67E22'
      return '#E74C3C'
    },

    onBarTap(e) {
      const idx = e.currentTarget.dataset.index
      const bar = this.data.bars[idx]
      if (bar) {
        wx.showToast({
          title: bar.fullLabel || (bar.value > 0 ? '+' + bar.value + 'h' : '无加班'),
          icon: 'none',
          duration: 2000
        })
      }
    }
  }
})
