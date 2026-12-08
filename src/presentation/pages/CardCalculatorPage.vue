<script setup lang="ts">
import { PhCaretDown, PhWarning } from '@phosphor-icons/vue'
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui'
import { computed, ref } from 'vue'
import CardReceipt from '@/presentation/components/CardReceipt.vue'
import InfoTip from '@/presentation/components/InfoTip.vue'
import SegmentedControl from '@/presentation/components/SegmentedControl.vue'
import { Card } from '@/presentation/components/ui/card'
import { Checkbox } from '@/presentation/components/ui/checkbox'
import { Input } from '@/presentation/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { useCardCalculator } from '@/presentation/composables/useCardCalculator'
import { formatCurrency, formatPercent, formatRate } from '@/presentation/format'

const {
  tables,
  cashText,
  optionKey,
  freeRate,
  tableId,
  rateText,
  table,
  option,
  options,
  tableRate,
  fieldErrors,
  pricing,
  error,
  rows,
  tidyCash,
} = useCardCalculator()

const detailsOpen = ref(false)

const tableOptions = tables.map((t) => ({ value: t.id, label: t.label }))

const LOSS_TOLERANCE = 0.005

const INFO = {
  loss: 'Cobrando o valor à vista no cartão, a taxa é descontada desse valor. A perda é o valor à vista menos o que cai na sua conta.',
  charge:
    'Valor no cartão = valor à vista ÷ (1 − taxa). Dividir, e não somar a taxa, é o que garante receber o valor à vista depois do desconto.',
}

const receipts = computed(() => {
  const data = pricing.value
  if (!data) return []
  const rate = formatRate(data.rate)
  return [
    { key: 'withoutPassing', title: 'Sem repassar', rule: 'Preço à vista no cartão', sale: data.withoutPassing },
    { key: 'addingRate', title: 'Somando a taxa', rule: `Preço + ${rate}`, sale: data.addingRate },
    { key: 'passingOn', title: 'Repassando a taxa', rule: `Preço ÷ (1 − ${rate})`, sale: data.passingOn },
  ]
})
</script>

<template>
  <section class="space-y-10">
    <div class="max-w-3xl">
      <h1 class="text-4xl leading-tight font-bold tracking-tight">Calculadora do cartão</h1>
      <p class="mt-2 text-lg text-body">
        Veja quanto a taxa do cartão leva de cada venda e quanto cobrar para receber o mesmo que à vista.
      </p>
    </div>

    <div class="grid items-start gap-8 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <Card class="gap-5 p-5 lg:sticky lg:top-24">
        <h2 class="text-lg font-semibold">A venda</h2>

        <div class="space-y-1.5">
          <label for="valor-a-vista" class="text-sm font-medium">Valor à vista</label>
          <div class="relative">
            <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">R$</span>
            <Input
              id="valor-a-vista"
              v-model="cashText"
              inputmode="decimal"
              autocomplete="off"
              placeholder="0,00"
              class="pl-9 text-right figure"
              :aria-invalid="!!fieldErrors.cash"
              :aria-describedby="fieldErrors.cash ? 'valor-a-vista-erro' : undefined"
              @blur="tidyCash"
            />
          </div>
          <p v-if="fieldErrors.cash" id="valor-a-vista-erro" class="text-xs text-destructive">{{ fieldErrors.cash }}</p>
        </div>

        <div class="space-y-1.5">
          <span id="pagamento" class="text-sm font-medium">Pagamento</span>
          <Select v-model="optionKey">
            <SelectTrigger aria-labelledby="pagamento" class="h-9! w-full bg-card shadow-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="o in options" :key="o.key" :value="o.key">
                {{ o.label }}
                <span v-if="o.rate !== null" class="ml-auto pl-4 text-muted-foreground tabular-nums">{{ formatRate(o.rate) }}</span>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-3 border-t pt-4">
          <span id="taxas" class="text-sm font-medium">Taxa</span>

          <template v-if="!freeRate">
            <SegmentedControl v-model="tableId" :options="tableOptions" label="Taxas de" size="sm" class="w-full *:flex-1" />
            <p class="text-xs text-muted-foreground">
              {{ table.settlement }}
              <strong class="font-medium text-foreground">{{ formatRate(tableRate) }}</strong> em {{ option.label.toLowerCase() }}.
            </p>
          </template>

          <label class="flex items-center gap-2 text-sm">
            <Checkbox :model-value="freeRate" @update:model-value="freeRate = $event === true" />
            Usar taxa livre
          </label>

          <div v-if="freeRate" class="space-y-1.5">
            <label for="taxa" class="sr-only">Taxa livre</label>
            <div class="relative">
              <Input
                id="taxa"
                v-model="rateText"
                inputmode="decimal"
                autocomplete="off"
                placeholder="0,00"
                class="pr-8 text-right figure"
                :aria-invalid="!!fieldErrors.rate"
                aria-describedby="taxa-ajuda"
              />
              <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">%</span>
            </div>
            <p id="taxa-ajuda" class="text-xs" :class="fieldErrors.rate ? 'text-destructive' : 'text-muted-foreground'">
              {{ fieldErrors.rate ?? 'Taxa de outra maquininha ou bandeira para essa forma de pagamento.' }}
            </p>
          </div>
        </div>
      </Card>

      <div class="min-w-0 space-y-10">
        <div aria-live="polite">
          <Card v-if="error" class="flex-row items-start gap-3 bg-destructive-soft p-5 text-destructive shadow-none ring-0">
            <PhWarning :size="20" class="shrink-0" aria-hidden="true" />
            <p>{{ error }} Confira a taxa.</p>
          </Card>

          <Card v-else-if="!pricing" class="border border-dashed bg-muted/40 p-6 text-body shadow-none ring-0">
            Digite o valor à vista para ver quanto a taxa leva e quanto cobrar no cartão.
          </Card>

          <div v-else class="grid gap-3 md:grid-cols-2">
            <Card class="gap-1 border-destructive/30 bg-destructive-soft p-5 shadow-none ring-0">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm text-body">
                  Cobrando {{ formatCurrency(pricing.cashPrice) }} {{ option.phrase }} sem repassar a taxa, você perde
                </p>
                <InfoTip :text="INFO.loss" class="-mt-1 -mr-2 shrink-0" />
              </div>
              <p class="figure text-4xl font-bold text-destructive">
                {{ formatCurrency(pricing.withoutPassing.loss >= LOSS_TOLERANCE ? pricing.withoutPassing.loss : 0) }}
              </p>
              <p class="text-sm text-body">
                A taxa de {{ formatRate(pricing.rate) }} é descontada da venda e você recebe
                {{ formatCurrency(pricing.withoutPassing.received) }}.
              </p>
            </Card>

            <Card class="gap-1 bg-accent p-5 shadow-none ring-0">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm text-body">Para receber {{ formatCurrency(pricing.cashPrice) }}, cobre {{ option.phrase }}</p>
                <InfoTip :text="INFO.charge" class="-mt-1 -mr-2 shrink-0" />
              </div>
              <p class="figure text-4xl font-bold text-accent-foreground">{{ formatCurrency(pricing.passingOn.charge) }}</p>
              <p class="text-sm text-body">
                <template v-if="pricing.installments > 1">
                  {{ pricing.installments }}x de {{ formatCurrency(pricing.passingOn.installment) }},
                </template>
                um acréscimo de {{ formatPercent(pricing.passingOn.markup) }} sobre o valor à vista.
              </p>
            </Card>
          </div>
        </div>

        <CollapsibleRoot v-if="pricing" v-model:open="detailsOpen" class="rounded-xl border bg-card shadow-card">
          <h2>
            <CollapsibleTrigger
              class="group flex w-full items-center justify-between gap-4 rounded-xl px-5 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span>
                <span class="block text-lg font-semibold">Visão detalhada</span>
                <span class="block text-sm font-normal text-muted-foreground">
                  {{ rows.length ? `Os três jeitos de cobrar e todas as opções: ${table.label}` : 'Os três jeitos de cobrar, lado a lado' }}
                </span>
              </span>
              <PhCaretDown
                :size="20"
                weight="bold"
                class="shrink-0 text-muted-foreground transition-transform duration-(--duration-base) ease-out group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </CollapsibleTrigger>
          </h2>
          <CollapsibleContent class="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
            <div class="space-y-10 border-t px-5 pt-6 pb-6">
            <section aria-labelledby="comparacao" class="space-y-4">
              <div>
                <h3 id="comparacao" class="text-xl font-semibold tracking-tight">A mesma venda de três jeitos</h3>
                <p class="text-muted-foreground">
                  Somar a taxa ao preço parece repassar, mas a taxa é descontada do valor maior e ainda falta dinheiro.
                </p>
              </div>
              <ul class="grid gap-6 md:grid-cols-3">
                <li v-for="receipt in receipts" :key="receipt.key" class="drop-shadow-[0_14px_20px_rgb(8_6_28/0.14)]">
                  <CardReceipt
                    :title="receipt.title"
                    :rule="receipt.rule"
                    :sale="receipt.sale"
                    :installments="pricing.installments"
                    :rate="pricing.rate"
                  />
                </li>
              </ul>
            </section>

            <section v-if="rows.length" aria-labelledby="todas-opcoes" class="space-y-3">
              <div>
                <h3 id="todas-opcoes" class="text-xl font-semibold tracking-tight">Todas as opções: {{ table.label }}</h3>
                <p class="text-muted-foreground">Com as taxas da tabela escolhida. Clique em uma linha para ver o detalhe.</p>
              </div>
              <Card class="gap-0 py-0">
                <Table>
                  <TableHeader class="bg-muted/60">
                    <TableRow>
                      <TableHead class="px-3">Pagamento</TableHead>
                      <TableHead class="px-3 text-right">Taxa</TableHead>
                      <TableHead class="px-3 text-right">Cobrar no cartão</TableHead>
                      <TableHead class="px-3 text-right">Valor da parcela</TableHead>
                      <TableHead class="px-3 text-right">Acréscimo</TableHead>
                      <TableHead class="px-3 text-right">Perde sem repassar</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody class="tabular-nums">
                    <TableRow
                      v-for="row in rows"
                      :key="row.key"
                      class="cursor-pointer"
                      :class="row.key === optionKey && 'bg-accent/50 hover:bg-accent/60'"
                      @click="optionKey = row.key"
                    >
                      <TableCell class="px-3 py-2 font-medium">
                        <button type="button" class="rounded-sm" :aria-pressed="row.key === optionKey" @click.stop="optionKey = row.key">
                          {{ row.label }}
                        </button>
                      </TableCell>
                      <TableCell class="px-3 py-2 text-right">{{ formatRate(row.pricing.rate) }}</TableCell>
                      <TableCell class="px-3 py-2 text-right font-medium">{{ formatCurrency(row.pricing.passingOn.charge) }}</TableCell>
                      <TableCell class="px-3 py-2 text-right">
                        {{ row.installments > 1 ? formatCurrency(row.pricing.passingOn.installment) : '–' }}
                      </TableCell>
                      <TableCell class="px-3 py-2 text-right">{{ formatPercent(row.pricing.passingOn.markup) }}</TableCell>
                      <TableCell class="px-3 py-2 text-right text-destructive">{{ formatCurrency(row.pricing.withoutPassing.loss) }}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </Card>
            </section>
            </div>
          </CollapsibleContent>
        </CollapsibleRoot>
      </div>
    </div>
  </section>
</template>
