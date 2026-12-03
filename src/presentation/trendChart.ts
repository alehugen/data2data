import type { EChartsOption } from 'echarts'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { init, use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import type { ChartTheme } from '@/presentation/composables/useChartTheme'
import { formatCurrency, formatCurrencyCompact } from '@/presentation/format'

use([BarChart, LineChart, GridComponent, LegendComponent, TooltipComponent, SVGRenderer])

export interface TrendSeries {
  name: string
  type: 'bar' | 'line'
  data: (number | null)[]
  color?: string
  stack?: string
}

export interface TrendData {
  categories: string[]
  series: TrendSeries[]
  highlightIndex?: number
}

export const trendHasData = (series: readonly TrendSeries[]) =>
  series.some((s) => s.data.some((value) => value !== null && value !== 0))

export function trendOption({ categories, series, highlightIndex }: TrendData, theme: ChartTheme): EChartsOption {
  const { chrome, series: palette, axisTooltip, fontFamily } = theme
  const hasLegend = series.length > 1
  const stackTops = new Map(series.filter((s) => s.stack).map((s) => [s.stack, s.name]))

  return {
    textStyle: { fontFamily },
    animationDuration: 500,
    grid: { left: 8, right: 16, top: hasLegend ? 40 : 12, bottom: 8, containLabel: true },
    legend: hasLegend
      ? { top: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: chrome.textMuted } }
      : undefined,
    tooltip: {
      ...axisTooltip,
      valueFormatter: (value) => (value == null ? '—' : formatCurrency(Number(value))),
    },
    xAxis: {
      type: 'category',
      data: categories,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: chrome.axis } },
      axisLabel: {
        color: chrome.textMuted,
        formatter: (value: string, index: number) => (index === highlightIndex ? `{active|${value}}` : value),
        rich: { active: { color: chrome.text, fontWeight: 700 } },
      },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: chrome.textMuted, formatter: (v: number) => formatCurrencyCompact(v) },
      splitLine: { lineStyle: { color: chrome.grid } },
    },
    series: series.map((s, i) => {
      const color = s.color ?? palette[i % palette.length]
      if (s.type === 'line') {
        return {
          type: 'line',
          name: s.name,
          data: s.data,
          color,
          lineStyle: { width: 2 },
          symbol: 'circle',
          symbolSize: 8,
          showSymbol: categories.length <= 12,
          connectNulls: false,
        }
      }
      const roundsEnd = !s.stack || stackTops.get(s.stack) === s.name
      return {
        type: 'bar',
        name: s.name,
        stack: s.stack,
        color,
        barMaxWidth: 28,
        data: s.data.map((value) => ({
          value,
          itemStyle: {
            borderRadius: roundsEnd ? ((value ?? 0) >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4]) : 0,
            borderColor: chrome.surface,
            borderWidth: s.stack ? 1 : 0,
          },
        })),
      }
    }),
  }
}

export function renderTrendSvg(data: TrendData, theme: ChartTheme, size: { width: number; height: number }): string {
  const chart = init(null, null, { renderer: 'svg', ssr: true, ...size })
  try {
    chart.setOption({ ...trendOption(data, theme), animation: false })
    return chart.renderToSVGString()
  } finally {
    chart.dispose()
  }
}
