import type {
  AbcAnalysis,
  AbcItemMovement,
  ChartBlock,
  DocumentBlock,
  DocumentCell,
  DocumentColumn,
  DocumentText,
  ProfitabilityItem,
  ReportDocument,
  SharesBlock,
  TableBlock,
} from '@/application'
import type { AbcClass } from '@/domain/abc'
import { abcClassification, abcEvolution, abcPeriodLabel, abcRanking, abcShares, type AbcRankingBasis } from '@/presentation/abcView'
import { MOVEMENT_LABELS } from '@/presentation/composables/useAbcAnalysis'
import { chartTheme } from '@/presentation/composables/useChartTheme'
import { formatAbcMonth, formatCurrency, formatNumber, formatPercent } from '@/presentation/format'
import { summarizeShares } from '@/presentation/shares'
import { renderTrendSvg, trendHasData } from '@/presentation/trendChart'

export interface AbcDocumentView {
  analysis: AbcAnalysis
  rankingBy: AbcRankingBasis
  profitRows: readonly ProfitabilityItem[]
  movementRows: readonly AbcItemMovement[]
}

export const ABC_BLOCK_TITLES = {
  distribution: 'Distribuição por classe',
  ranking: 'Ranking de itens',
  evolution: 'Evolução mensal',
  profitRanking: 'Lucro por item',
  profitTable: 'Lucratividade por item',
  movement: 'Movimentação',
} as const

export type AbcBlockId = keyof typeof ABC_BLOCK_TITLES

const BLOCK_IDS = Object.keys(ABC_BLOCK_TITLES) as AbcBlockId[]
const CHART_SIZE = { width: 1000, height: 360 }

const theme = { ...chartTheme('light'), fontFamily: 'Roboto' }

const text = (value: string): DocumentText => ({ text: value })
const money = (value: number): DocumentText => ({ text: formatCurrency(value), tone: value < 0 ? 'negative' : undefined })
const optional = (value: number | null, format: (value: number) => string) => text(value !== null ? format(value) : '–')
const classColor = (abcClass: AbcClass | null) => (abcClass ? theme.abcClass[abcClass] : theme.chrome.textMuted)
const classCell = (abcClass: AbcClass | null): DocumentText =>
  abcClass ? { text: abcClass, swatch: classColor(abcClass) } : { text: '–', tone: 'muted' }
const change = (value: number, format: (value: number) => string): DocumentText => ({
  text: `${value > 0 ? '+' : ''}${format(value)}`,
  tone: value > 0 ? 'positive' : value < 0 ? 'negative' : 'muted',
})

const column = (label: string, kind: DocumentColumn['kind'] = 'number'): DocumentColumn => ({ label, kind })
const ITEM = column('Item', 'text')
const CLASS = column('Classe', 'label')
const BAR = column('', 'bar')

const itemName = (item: ProfitabilityItem) => text(item.costMissing ? `${item.description} *` : item.description)
const missingCostNote = (items: readonly ProfitabilityItem[]) =>
  items.some((item) => item.costMissing) ? '* Custo não cadastrado: o lucro e a margem do item ficam inflados.' : undefined

type Untitled<Block> = Omit<Block, 'title'>
type BlockContent = Untitled<TableBlock> | Untitled<SharesBlock> | Untitled<ChartBlock>

const BUILDERS: Record<AbcBlockId, (view: AbcDocumentView) => BlockContent | null> = {
  distribution: ({ analysis }) => ({
    kind: 'shares',
    subtitle: `Quanto cada classe representa em ${abcPeriodLabel(analysis)}`,
    shares: abcShares(analysis, theme).map(({ title, segments, formatValue }) => {
      const { total, proportional, share } = summarizeShares(segments)
      return {
        title,
        total: formatValue(total),
        proportional,
        segments: segments.map((segment) => ({
          ...segment,
          text: proportional ? `${formatPercent(share(segment.value))} (${formatValue(segment.value)})` : formatValue(segment.value),
        })),
      }
    }),
  }),

  ranking: ({ analysis, rankingBy }) => ({
    kind: 'table',
    subtitle: `Por ${rankingBy === 'quantity' ? 'quantidade vendida' : 'faturamento'} em ${abcPeriodLabel(analysis)}. A cor indica a classe ABC.`,
    columns: [ITEM, CLASS, BAR, column('Quantidade'), column('Faturamento')],
    rows: abcRanking(analysis, rankingBy).map((item): DocumentCell[] => [
      text(item.description),
      classCell(item.abcClass),
      { bar: item[rankingBy], color: classColor(item.abcClass) },
      text(formatNumber(item.quantity)),
      money(item.value),
    ]),
  }),

  evolution: ({ analysis }) => {
    const data = abcEvolution(analysis, theme)
    if (analysis.months.length < 2 || !trendHasData(data.series)) return null
    return {
      kind: 'chart',
      subtitle: 'Faturamento por classe em cada mês importado',
      svg: renderTrendSvg(data, theme, CHART_SIZE),
    }
  },

  profitRanking: ({ analysis }) => {
    const items = analysis.profitability?.items
    if (!items?.length) return null
    return {
      kind: 'table',
      subtitle: `Do mais ao menos lucrativo em ${abcPeriodLabel(analysis)}. A cor indica a classe ABC.`,
      columns: [ITEM, CLASS, BAR, column('Lucro bruto'), column('Margem'), column('Lucro/un.')],
      rows: items.map((item): DocumentCell[] => [
        itemName(item),
        classCell(item.abcClass),
        { bar: item.profit, color: classColor(item.abcClass) },
        money(item.profit),
        optional(item.margin, formatPercent),
        optional(item.profitPerUnit, formatCurrency),
      ]),
      note: missingCostNote(items),
    }
  },

  profitTable: ({ analysis, profitRows }) => {
    if (!profitRows.length) return null
    return {
      kind: 'table',
      subtitle: `Cruzamento da Curva ABC com o relatório de lucro por produto de ${abcPeriodLabel(analysis)}`,
      columns: [
        ITEM,
        CLASS,
        column('Qtde'),
        column('Valor vendido'),
        column('Custo'),
        column('Materiais'),
        column('Impostos'),
        column('Lucro bruto'),
        column('Margem'),
        column('Lucro/un.'),
      ],
      rows: profitRows.map((item) => [
        itemName(item),
        classCell(item.abcClass),
        text(formatNumber(item.quantity)),
        money(item.revenue),
        money(item.cost),
        money(item.materials),
        money(item.tax),
        money(item.profit),
        optional(item.margin, formatPercent),
        optional(item.profitPerUnit, formatCurrency),
      ]),
      note: missingCostNote(profitRows),
    }
  },

  movement: ({ analysis, movementRows }) => {
    if (!analysis.previous || !movementRows.length) return null
    const before = formatAbcMonth(analysis.previous.report)
    const now = abcPeriodLabel(analysis)
    return {
      kind: 'table',
      subtitle: `Comparação de ${now} com ${before}`,
      columns: [
        ITEM,
        column(`Classe em ${before}`, 'label'),
        column(`Classe em ${now}`, 'label'),
        column('Situação', 'label'),
        column('Quantidade'),
        column('Variação'),
        column('Faturamento'),
        column('Variação'),
      ],
      rows: movementRows.map((m) => [
        text(m.description),
        classCell(m.from),
        classCell(m.to),
        text(MOVEMENT_LABELS[m.movement]),
        text(formatNumber(m.quantity)),
        change(m.quantity - m.previousQuantity, formatNumber),
        money(m.value),
        change(m.value - m.previousValue, formatCurrency),
      ]),
    }
  },
}

const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '-')

export function buildAbcDocument(view: AbcDocumentView, only?: AbcBlockId): ReportDocument {
  const period = abcPeriodLabel(view.analysis)
  const blocks = (only ? [only] : BLOCK_IDS).flatMap((id): DocumentBlock[] => {
    const content = BUILDERS[id](view)
    return content ? [{ ...content, title: ABC_BLOCK_TITLES[id] }] : []
  })
  return {
    fileName: `${safeFileName(['Curva ABC', period, ...(only ? [ABC_BLOCK_TITLES[only]] : [])].join(' - '))}.pdf`,
    title: `Curva ABC: ${period}`,
    subtitle: abcClassification(view.analysis),
    blocks,
  }
}
