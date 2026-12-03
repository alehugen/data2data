<script setup lang="ts">
import { PhWarning, PhX } from '@phosphor-icons/vue'
import { computed, ref } from 'vue'
import { ABC_ALL_MONTHS, AbcMovement, abcYearKey } from '@/application'
import { ABC_CLASSES, type AbcClass } from '@/domain/abc'
import { ratio, relativeChange } from '@/domain/shared'
import { ABC_BLOCK_TITLES, buildAbcDocument, type AbcBlockId } from '@/presentation/abcDocument'
import {
  abcClassification,
  abcEvolution,
  abcPeriodLabel,
  abcRanking,
  abcShares,
  isCombined,
  type AbcRankingBasis,
} from '@/presentation/abcView'
import AbcBadge from '@/presentation/components/AbcBadge.vue'
import ChartCard from '@/presentation/components/ChartCard.vue'
import ExportPdfButton from '@/presentation/components/ExportPdfButton.vue'
import InsightList from '@/presentation/components/InsightList.vue'
import NotFound from '@/presentation/components/NotFound.vue'
import PageHeader from '@/presentation/components/PageHeader.vue'
import PageSection from '@/presentation/components/PageSection.vue'
import PeriodSelect from '@/presentation/components/PeriodSelect.vue'
import RankingBarChart from '@/presentation/components/RankingBarChart.vue'
import ReportLayout from '@/presentation/components/ReportLayout.vue'
import type { NavSection } from '@/presentation/components/SectionNav.vue'
import SectionHeading from '@/presentation/components/SectionHeading.vue'
import SegmentedControl from '@/presentation/components/SegmentedControl.vue'
import ShareBar from '@/presentation/components/ShareBar.vue'
import SortableHead from '@/presentation/components/SortableHead.vue'
import StatCard from '@/presentation/components/StatCard.vue'
import StatGrid from '@/presentation/components/StatGrid.vue'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { Badge } from '@/presentation/components/ui/badge'
import { Button } from '@/presentation/components/ui/button'
import { Card } from '@/presentation/components/ui/card'
import TrendChart from '@/presentation/components/TrendChart.vue'
import { MOVEMENT_LABELS, useAbcAnalysis } from '@/presentation/composables/useAbcAnalysis'
import { useChartTheme } from '@/presentation/composables/useChartTheme'
import { useDocumentExport } from '@/presentation/composables/useDocumentExport'
import { useTableSort } from '@/presentation/composables/useTableSort'
import {
  formatAbcMonth,
  formatCurrency,
  formatCurrencyCompact,
  formatNumber,
  formatPercent,
} from '@/presentation/format'
import { trendHasData } from '@/presentation/trendChart'

const { analysis, selectedId, insights, profitInsights } = useAbcAnalysis()
const theme = useChartTheme()

const RANKING_OPTIONS = [
  { value: 'quantity', label: 'Quantidade' },
  { value: 'value', label: 'Faturamento' },
] as const
const rankingBy = ref<AbcRankingBasis>('quantity')

const scope = computed(() => (combined.value ? 'período' : 'mês'))

const INFO = computed(() => ({
  revenue: `Soma do valor total de todos os itens da Curva ABC do ${scope.value}. A variação compara com o mês anterior importado.`,
  quantity: `Soma das quantidades vendidas de todos os itens no ${scope.value}.`,
  items: `Quantidade de produtos diferentes (pelo código) com venda no ${scope.value}.`,
  averagePrice: 'Faturamento ÷ quantidade vendida: quanto, em média, cada unidade vendida rendeu.',
  distribution:
    `Participação de cada classe no total do ${scope.value}. A classe A reúne os poucos itens que concentram a maior parte do critério do relatório (geralmente ~80%), a B os intermediários e a C o restante. ${scope.value === 'mês' ? 'A classificação vem do sistema de origem.' : 'Com meses combinados, a classificação é recalculada sobre o total.'}`,
  ranking:
    'Itens ordenados pela quantidade vendida ou pelo faturamento, conforme a opção escolhida. A cor indica a classe ABC do item.',
  evolution:
    'Faturamento de cada mês importado, dividido por classe. Quando há relatório de lucro, a linha mostra o lucro bruto de cada mês para comparar com as vendas.',
  movement:
    'Compara cada item com o mês anterior importado, pelo código. Novo: não vendeu antes. Subiu/Caiu: mudou de classe (A é a melhor). Saiu: não vendeu neste mês.',
  profit: 'Lucro bruto = valor vendido − custo gerencial − impostos − materiais, somado em todos os itens. A taxa financeira e o lucro informados no relatório não entram na conta.',
  margin: 'Lucro ÷ valor vendido. Mostra quanto de cada real vendido vira lucro. A variação é em pontos percentuais (p.p.): de 20% para 22% são +2 p.p.',
  cost: 'Soma do custo gerencial dos itens vendidos (custo de aquisição do produto). O percentual é custo ÷ valor vendido.',
  taxes: 'Soma de impostos e materiais usados na aplicação dos itens vendidos. O percentual é sobre o valor vendido.',
  profitRanking: `Itens ordenados pelo lucro bruto em reais no ${scope.value}. A cor indica a classe ABC; o tooltip mostra a margem e o lucro por unidade.`,
  profitTable:
    `Valores do relatório de lucro por produto, com a classe da Curva ABC do mesmo ${scope.value}. O alerta indica custo zerado, o que costuma ser falta de cadastro e infla a margem. Clique no título de uma coluna para ordenar.`,
}))

const current = computed(() => analysis.value?.current)
const previous = computed(() => analysis.value?.previous)
const profitability = computed(() => analysis.value?.profitability ?? null)
const previousLabel = computed(() => (previous.value ? formatAbcMonth(previous.value.report) : undefined))
const combined = computed(() => analysis.value !== null && isCombined(analysis.value))
const currentLabel = computed(() => (analysis.value ? abcPeriodLabel(analysis.value) : ''))
const monthKey = computed({
  get: () => (combined.value && selectedId.value ? selectedId.value : (current.value?.report.id ?? '')),
  set: (key: string) => (selectedId.value = key),
})
const monthGroups = computed(() => {
  const months = analysis.value?.months ?? []
  const dated = months.filter((m) => m.report.period)
  const years = [...new Set(dated.map((m) => m.report.period!.year))]
  const yearOptions = years
    .filter((year) => dated.filter((m) => m.report.period!.year === year).length > 1)
    .reverse()
    .map((year) => ({ key: abcYearKey(year), label: `Acumulado ${year}` }))
  return [
    { label: 'Mês', options: [...months].reverse().map((m) => ({ key: m.report.id, label: formatAbcMonth(m.report) })) },
    {
      label: 'Combinado',
      options: dated.length > 1
        ? [{ key: ABC_ALL_MONTHS, label: `Todos os meses (${dated.length})` }, ...(years.length > 1 ? yearOptions : [])]
        : [],
    },
  ]
})
const shareOfRevenue = (value: number) => ratio(value, profitability.value?.totals.revenue ?? 0) ?? 0
const classLabel = (abcClass: AbcClass | null) => (abcClass ? `Classe ${abcClass}` : 'Sem classe na Curva ABC')
const classColor = (abcClass: AbcClass | null) => (abcClass ? theme.value.abcClass[abcClass] : theme.value.chrome.textMuted)

const kpis = computed(() => {
  const c = current.value
  if (!c) return []
  const p = previous.value
  const average = (s: { value: number; quantity: number }) => (s.quantity ? s.value / s.quantity : 0)
  return [
    { label: 'Faturamento', value: formatCurrencyCompact(c.value), delta: relativeChange(c.value, p?.value), info: INFO.value.revenue },
    { label: 'Quantidade vendida', value: formatNumber(c.quantity), delta: relativeChange(c.quantity, p?.quantity), info: INFO.value.quantity },
    { label: 'Itens vendidos', value: formatNumber(c.items), delta: relativeChange(c.items, p?.items), info: INFO.value.items },
    {
      label: 'Valor médio por unidade',
      value: formatCurrency(average(c)),
      delta: p ? relativeChange(average(c), average(p)) : null,
      info: INFO.value.averagePrice,
    },
  ]
})

const otherCosts = (totals: { tax: number; materials: number }) => totals.tax + totals.materials

const profitKpis = computed(() => {
  const data = profitability.value
  if (!data) return []
  const { totals, previousTotals } = data
  return [
    { label: 'Lucro bruto', value: formatCurrencyCompact(totals.profit), delta: relativeChange(totals.profit, previousTotals?.profit), info: INFO.value.profit },
    {
      label: 'Margem de lucro',
      value: totals.margin !== null ? formatPercent(totals.margin) : '–',
      delta: totals.margin !== null && previousTotals?.margin != null ? totals.margin - previousTotals.margin : null,
      deltaUnit: 'points' as const,
      info: INFO.value.margin,
    },
    {
      label: 'Custo gerencial',
      value: formatCurrencyCompact(totals.cost),
      hint: `${formatPercent(shareOfRevenue(totals.cost))} do valor vendido`,
      delta: relativeChange(totals.cost, previousTotals?.cost),
      lowerIsBetter: true,
      info: INFO.value.cost,
    },
    {
      label: 'Impostos e materiais',
      value: formatCurrencyCompact(otherCosts(totals)),
      hint: `${formatPercent(shareOfRevenue(otherCosts(totals)))} do valor vendido`,
      delta: previousTotals ? relativeChange(otherCosts(totals), otherCosts(previousTotals)) : null,
      lowerIsBetter: true,
      info: INFO.value.taxes,
    },
  ]
})

const shares = computed(() => (analysis.value ? abcShares(analysis.value, theme.value) : []))

const rankingItems = computed(() =>
  (analysis.value ? abcRanking(analysis.value, rankingBy.value) : []).map((item) => ({
    label: item.description,
    value: item[rankingBy.value],
    color: theme.value.abcClass[item.abcClass],
    detail:
      rankingBy.value === 'quantity'
        ? `Classe ${item.abcClass}, ${formatCurrency(item.value)}`
        : `Classe ${item.abcClass}, ${formatNumber(item.quantity)} un.`,
  })),
)

const evolution = computed(() => (analysis.value ? abcEvolution(analysis.value, theme.value) : { categories: [], series: [] }))

const profitRanking = computed(() =>
  (profitability.value?.items ?? []).map((item) => ({
    label: item.description,
    value: item.profit,
    color: classColor(item.abcClass),
    detail: `${classLabel(item.abcClass)}, margem de ${formatPercent(item.margin ?? 0)}${item.profitPerUnit !== null ? `, ${formatCurrency(item.profitPerUnit)}/un.` : ''}`,
  })),
)

const navSections = computed<NavSection[]>(() => {
  const data = analysis.value
  if (!data) return []
  return [
    { id: 'indicadores', label: 'Indicadores' },
    { id: 'analise', label: 'Pontos de análise' },
    { id: 'classes', label: 'Classes e ranking' },
    ...(data.months.length > 1 ? [{ id: 'evolucao', label: 'Evolução mensal' }] : []),
    ...(data.profitability
      ? [
          { id: 'lucratividade', label: 'Lucratividade' },
          { id: 'lucro-por-item', label: 'Lucro por item', nested: true },
          { id: 'tabela-lucro', label: 'Tabela de lucro', nested: true },
        ]
      : []),
    ...(data.previous && data.movements.length ? [{ id: 'movimentacao', label: 'Movimentação' }] : []),
  ]
})

const profitSort = useTableSort(() => profitability.value?.items ?? [], {
  description: (item) => item.description,
  abcClass: (item) => item.abcClass,
  quantity: (item) => item.quantity,
  revenue: (item) => item.revenue,
  cost: (item) => item.cost,
  materials: (item) => item.materials,
  tax: (item) => item.tax,
  profit: (item) => item.profit,
  margin: (item) => item.margin,
  profitPerUnit: (item) => item.profitPerUnit,
})

const movementSort = useTableSort(() => analysis.value?.movements ?? [], {
  description: (m) => m.description,
  abcClass: (m) => m.to ?? m.from,
  movement: (m) => MOVEMENT_LABELS[m.movement],
  quantity: (m) => m.quantity,
  value: (m) => m.value,
})

const { exporting, exportError, exportDocument } = useDocumentExport<AbcBlockId | 'all'>()

function exportPdf(key: AbcBlockId | 'all') {
  const data = analysis.value
  if (!data) return
  const view = { analysis: data, rankingBy: rankingBy.value, profitRows: profitSort.rows, movementRows: movementSort.rows }
  return exportDocument(key, () => buildAbcDocument(view, key === 'all' ? undefined : key))
}

const exportButton = (id: AbcBlockId) => ({
  label: `Exportar ${ABC_BLOCK_TITLES[id]} em PDF`,
  loading: exporting.value === id,
  disabled: exporting.value !== null,
  onClick: () => exportPdf(id),
})

const movementTone: Record<AbcMovement, string> = {
  new: 'bg-accent text-accent-foreground',
  up: 'bg-success-soft text-success',
  down: 'bg-destructive-soft text-destructive',
  gone: 'bg-muted text-muted-foreground',
  same: 'bg-transparent text-muted-foreground',
}
</script>

<template>
  <NotFound
    v-if="!analysis"
    message="Curva ABC"
    description="Nenhum relatório de Curva ABC importado ainda."
    action="Importar relatórios"
  />

  <div v-else-if="current" class="space-y-6">
    <PageHeader title="Curva ABC" :subtitle="abcClassification(analysis)">
      <template #actions>
        <ExportPdfButton
          label="Exportar tudo em PDF"
          text="Exportar tudo em PDF"
          size="lg"
          :loading="exporting === 'all'"
          :disabled="exporting !== null"
          @click="exportPdf('all')"
        />
      </template>
    </PageHeader>

    <ReportLayout :sections="navSections">
      <template #controls>
        <PeriodSelect v-model="monthKey" :groups="monthGroups" />
      </template>

      <PageSection id="indicadores" class="space-y-3">
        <SectionHeading title="Indicadores de vendas" :subtitle="`Resultado de ${currentLabel}`" />
        <StatGrid columns="grid-cols-2 lg:grid-cols-4">
          <StatCard
            v-for="kpi in kpis"
            :key="kpi.label"
            :label="kpi.label"
            :value="kpi.value"
            :delta="kpi.delta"
            :delta-label="previousLabel"
            :info="kpi.info"
          />
        </StatGrid>
      </PageSection>

      <PageSection id="analise" class="space-y-3">
        <SectionHeading title="Pontos de análise" subtitle="Vendas e classificação ABC" />
        <InsightList :insights="insights" />
      </PageSection>

      <PageSection id="classes" class="grid gap-3 lg:grid-cols-5">
        <ChartCard
          title="Distribuição por classe"
          :subtitle="`Quanto cada classe representa em ${currentLabel}`"
          :info="INFO.distribution"
          class="lg:col-span-2"
        >
          <template #actions><ExportPdfButton v-bind="exportButton('distribution')" /></template>
          <div class="space-y-5">
            <ShareBar
              v-for="share in shares"
              :key="share.title"
              :title="share.title"
              :segments="share.segments"
              :format-value="share.formatValue"
            />
          </div>
        </ChartCard>

        <ChartCard
          title="Ranking de itens"
          subtitle="Cor indica a classe ABC"
          :info="INFO.ranking"
          class="lg:col-span-3"
        >
          <template #actions><ExportPdfButton v-bind="exportButton('ranking')" /></template>
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <ul class="flex gap-4 text-xs text-muted-foreground" aria-label="Legenda">
              <li v-for="abcClass in ABC_CLASSES" :key="abcClass" class="flex items-center gap-1.5">
                <span class="size-2.5 rounded-sm" :style="{ background: theme.abcClass[abcClass] }" />Classe {{ abcClass }}
              </li>
            </ul>
            <SegmentedControl v-model="rankingBy" :options="RANKING_OPTIONS" label="Ordenar por" size="sm" />
          </div>
          <RankingBarChart
            :items="rankingItems"
            :value-label="rankingBy === 'quantity' ? 'Quantidade' : 'Faturamento'"
            :format-value="rankingBy === 'quantity' ? formatNumber : formatCurrency"
            :format-axis="rankingBy === 'quantity' ? formatNumber : formatCurrencyCompact"
          />
        </ChartCard>
      </PageSection>

      <PageSection v-if="analysis.months.length > 1" id="evolucao">
        <ChartCard
          title="Evolução mensal"
          subtitle="Faturamento por classe em cada mês importado"
          :info="INFO.evolution"
        >
          <template v-if="trendHasData(evolution.series)" #actions><ExportPdfButton v-bind="exportButton('evolution')" /></template>
          <TrendChart v-bind="evolution" />
        </ChartCard>
      </PageSection>

      <PageSection v-if="profitability" id="lucratividade" class="space-y-6 border-t border-border pt-8">
        <SectionHeading
          title="Lucratividade"
          :subtitle="`Cruzamento da Curva ABC com o relatório de lucro por produto de ${currentLabel}`"
        />

        <StatGrid columns="grid-cols-2 lg:grid-cols-4">
          <StatCard
            v-for="kpi in profitKpis"
            :key="kpi.label"
            :label="kpi.label"
            :value="kpi.value"
            :hint="kpi.hint"
            :delta="kpi.delta"
            :delta-label="previousLabel"
            :delta-unit="kpi.deltaUnit"
            :lower-is-better="kpi.lowerIsBetter"
            :info="kpi.info"
          />
        </StatGrid>

        <InsightList :insights="profitInsights" />

        <PageSection id="lucro-por-item">
          <ChartCard title="Lucro por item" subtitle="Do mais ao menos lucrativo" :info="INFO.profitRanking">
            <template v-if="profitRanking.length" #actions><ExportPdfButton v-bind="exportButton('profitRanking')" /></template>
            <RankingBarChart
              :items="profitRanking"
              value-label="Lucro bruto"
              :format-value="formatCurrency"
              :format-axis="formatCurrencyCompact"
            />
          </ChartCard>
        </PageSection>

        <PageSection id="tabela-lucro" class="space-y-3">
          <SectionHeading :title="`Lucratividade por item: ${currentLabel}`" :info="INFO.profitTable">
            <template v-if="profitSort.rows.length" #actions><ExportPdfButton v-bind="exportButton('profitTable')" /></template>
          </SectionHeading>
          <Card class="gap-0 py-0">
            <Table>
              <TableHeader class="bg-muted/60">
                <TableRow>
                  <SortableHead :sort="profitSort" column="description">Item</SortableHead>
                  <SortableHead :sort="profitSort" column="abcClass">Classe</SortableHead>
                  <SortableHead :sort="profitSort" column="quantity" align="right">Qtde</SortableHead>
                  <SortableHead :sort="profitSort" column="revenue" align="right">Valor vendido</SortableHead>
                  <SortableHead :sort="profitSort" column="cost" align="right">Custo</SortableHead>
                  <SortableHead :sort="profitSort" column="materials" align="right">Materiais</SortableHead>
                  <SortableHead :sort="profitSort" column="tax" align="right">Impostos</SortableHead>
                  <SortableHead :sort="profitSort" column="profit" align="right">Lucro bruto</SortableHead>
                  <SortableHead :sort="profitSort" column="margin" align="right">Margem</SortableHead>
                  <SortableHead :sort="profitSort" column="profitPerUnit" align="right">Lucro/un.</SortableHead>
                </TableRow>
              </TableHeader>
              <TableBody class="tabular-nums">
                <TableRow v-for="item in profitSort.rows" :key="item.code">
                  <TableCell class="min-w-36 px-3 py-2 whitespace-normal">
                    <span class="inline-flex items-center gap-1.5">
                      {{ item.description }}
                      <span v-if="item.costMissing" class="inline-flex text-destructive" title="Custo não cadastrado">
                        <PhWarning :size="16" weight="fill" aria-hidden="true" />
                        <span class="sr-only">Custo não cadastrado</span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell class="px-3 py-2"><AbcBadge :abc-class="item.abcClass" /></TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatNumber(item.quantity) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatCurrency(item.revenue) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatCurrency(item.cost) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatCurrency(item.materials) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatCurrency(item.tax) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right font-medium" :class="item.profit < 0 && 'text-destructive'">{{ formatCurrency(item.profit) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ item.margin !== null ? formatPercent(item.margin) : '–' }}</TableCell>
                  <TableCell class="px-3 py-2 text-right text-muted-foreground">{{ item.profitPerUnit !== null ? formatCurrency(item.profitPerUnit) : '–' }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </PageSection>
      </PageSection>

      <Card v-else class="flex-row items-start gap-3 border border-dashed bg-muted/40 p-4 text-sm text-body shadow-none ring-0">
        <PhWarning :size="20" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        <p>
          Importe o relatório de <strong class="font-medium text-foreground">lucro por produto</strong> de {{ currentLabel }} para ver a
          lucratividade cruzada com a Curva ABC.
        </p>
      </Card>

      <PageSection v-if="previous && analysis.movements.length" id="movimentacao" class="space-y-3">
        <SectionHeading :title="`Movimentação: ${previousLabel} → ${currentLabel}`" :info="INFO.movement">
          <template #actions><ExportPdfButton v-bind="exportButton('movement')" /></template>
        </SectionHeading>
        <Card class="gap-0 py-0">
          <Table>
            <TableHeader class="bg-muted/60">
              <TableRow>
                <SortableHead :sort="movementSort" column="description">Item</SortableHead>
                <SortableHead :sort="movementSort" column="abcClass">Classe</SortableHead>
                <SortableHead :sort="movementSort" column="movement">Situação</SortableHead>
                <SortableHead :sort="movementSort" column="quantity" align="right">Quantidade</SortableHead>
                <SortableHead :sort="movementSort" column="value" align="right">Faturamento</SortableHead>
              </TableRow>
            </TableHeader>
            <TableBody class="tabular-nums">
              <TableRow v-for="m in movementSort.rows" :key="m.code">
                <TableCell class="px-3 py-2">{{ m.description }}</TableCell>
                <TableCell class="px-3 py-2 whitespace-nowrap">
                  <span class="inline-flex items-center gap-1.5">
                    <AbcBadge :abc-class="m.from" />
                    <span aria-hidden="true" class="text-muted-foreground">→</span>
                    <AbcBadge :abc-class="m.to" />
                  </span>
                </TableCell>
                <TableCell class="px-3 py-2">
                  <Badge :class="movementTone[m.movement]">{{ MOVEMENT_LABELS[m.movement] }}</Badge>
                </TableCell>
                <TableCell class="px-3 py-2 text-right whitespace-nowrap">
                  {{ formatNumber(m.quantity) }}
                  <span class="ml-1 text-xs" :class="m.quantity - m.previousQuantity >= 0 ? 'text-success' : 'text-destructive'">
                    ({{ m.quantity - m.previousQuantity >= 0 ? '+' : '' }}{{ formatNumber(m.quantity - m.previousQuantity) }})
                  </span>
                </TableCell>
                <TableCell class="px-3 py-2 text-right whitespace-nowrap">
                  {{ formatCurrency(m.value) }}
                  <span class="ml-1 text-xs" :class="m.value - m.previousValue >= 0 ? 'text-success' : 'text-destructive'">
                    ({{ m.value - m.previousValue >= 0 ? '+' : '' }}{{ formatCurrencyCompact(m.value - m.previousValue) }})
                  </span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>
      </PageSection>

    </ReportLayout>

    <div
      v-if="exportError"
      role="alert"
      class="fixed inset-x-4 bottom-4 z-(--layer-header) mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive shadow-floating"
    >
      {{ exportError }}
      <Button variant="ghost" size="icon-sm" aria-label="Fechar aviso" @click="exportError = null">
        <PhX weight="bold" aria-hidden="true" />
      </Button>
    </div>
  </div>
</template>
