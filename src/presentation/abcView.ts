import type { AbcAnalysis } from '@/application'
import { ABC_CLASSES, type AbcClass } from '@/domain/abc'
import type { ChartTheme } from '@/presentation/composables/useChartTheme'
import { formatAbcMonth, formatCurrency, formatNumber, formatPeriod } from '@/presentation/format'
import type { ShareSegment } from '@/presentation/shares'
import type { TrendData } from '@/presentation/trendChart'

export type AbcRankingBasis = 'quantity' | 'value'

export interface AbcShare {
  title: string
  segments: ShareSegment[]
  formatValue: (value: number) => string
}

const BASIS_LABELS = { quantity: 'quantidade vendida', value: 'faturamento' } as const

export const isCombined = ({ periods }: AbcAnalysis) => periods.length > 1

export function abcPeriodLabel(analysis: AbcAnalysis): string {
  const { periods, current } = analysis
  return isCombined(analysis) ? `${formatPeriod(periods[0]!)} a ${formatPeriod(periods.at(-1)!)}` : formatAbcMonth(current.report)
}

export function abcClassification(analysis: AbcAnalysis): string {
  const { basis } = analysis.current.report
  if (!basis) return 'Classificação conforme o relatório de origem'
  return isCombined(analysis)
    ? `Classificação recalculada por ${BASIS_LABELS[basis]} sobre ${abcPeriodLabel(analysis)}: classe A até 80% do total, B até 95%`
    : `Classificação por ${BASIS_LABELS[basis]}, como no relatório de origem`
}

export function abcShares({ current, profitability }: AbcAnalysis, theme: ChartTheme): AbcShare[] {
  const byClass = (pick: (abcClass: AbcClass) => number): ShareSegment[] =>
    ABC_CLASSES.map((abcClass) => ({ label: `Classe ${abcClass}`, value: pick(abcClass), color: theme.abcClass[abcClass] }))

  const shares: AbcShare[] = [
    { title: 'Itens', segments: byClass((c) => current.byClass[c].items), formatValue: (v) => `${formatNumber(v)} itens` },
    { title: 'Quantidade', segments: byClass((c) => current.byClass[c].quantity), formatValue: (v) => `${formatNumber(v)} un.` },
    { title: 'Faturamento', segments: byClass((c) => current.byClass[c].value), formatValue: formatCurrency },
  ]
  if (profitability) {
    const segments = byClass((c) => profitability.byClass[c].profit)
    const outside = profitability.outsideAbc.profit
    if (outside) segments.push({ label: 'Fora da curva', value: outside, color: theme.chrome.textMuted })
    shares.push({ title: 'Lucro', segments, formatValue: formatCurrency })
  }
  return shares
}

export const abcRanking = ({ ranking }: AbcAnalysis, by: AbcRankingBasis) => [...ranking].sort((a, b) => b[by] - a[by])

export function abcEvolution(analysis: AbcAnalysis, theme: ChartTheme): TrendData {
  const { months, current } = analysis
  const index = isCombined(analysis) ? -1 : months.findIndex((m) => m.report.id === current.report.id)
  return {
    categories: months.map((m) => formatAbcMonth(m.report)),
    highlightIndex: index === -1 ? undefined : index,
    series: [
      ...ABC_CLASSES.map((abcClass) => ({
        name: `Classe ${abcClass}`,
        type: 'bar' as const,
        stack: 'class',
        color: theme.abcClass[abcClass],
        data: months.map((m) => m.byClass[abcClass].value),
      })),
      ...(months.some((m) => m.profitReport)
        ? [{ name: 'Lucro bruto', type: 'line' as const, color: theme.chrome.text, data: months.map((m) => m.profitReport?.totals.profit ?? null) }]
        : []),
    ],
  }
}
