<script setup lang="ts">
import { PhWarning } from '@phosphor-icons/vue'
import { computed } from 'vue'
import CardReceipt from '@/presentation/components/CardReceipt.vue'
import InfoTip from '@/presentation/components/InfoTip.vue'
import { Card } from '@/presentation/components/ui/card'
import { Input } from '@/presentation/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { INSTALLMENT_OPTIONS, useCardCalculator } from '@/presentation/composables/useCardCalculator'
import { formatCurrency, formatPercent, formatRate } from '@/presentation/format'

const { cashText, mdrText, anticipationText, installments, fieldErrors, pricing, error, table, tidyCash } =
  useCardCalculator()

const installmentsKey = computed({
  get: () => String(installments.value),
  set: (value: string) => (installments.value = Number(value)),
})

const LOSS_TOLERANCE = 0.005

const INFO = {
  loss:
    'Cobrando o valor à vista dividido nas parcelas, a maquininha desconta a taxa e a antecipação desse valor. A perda é o valor à vista menos o que cai na sua conta.',
  charge:
    'Valor no cartão = valor à vista ÷ (1 − parte que fica com a maquininha). Dividir, e não somar a taxa, é o que garante receber o valor à vista depois dos descontos.',
  anticipation:
    'Antecipação do parcelamento = antecipação ao mês × prazo médio das parcelas, (parcelas + 1) ÷ 2 meses. Ela é descontada do que sobra depois da taxa da maquininha.',
}

const ruleOf = {
  withoutPassing: () => 'Preço à vista nas parcelas',
  addingRates: () =>
    `Preço + ${formatRate(pricing.value!.rates.mdr)} + ${formatRate(pricing.value!.anticipationRate)}`,
  passingOn: () => `Preço ÷ (1 − ${formatRate(pricing.value!.keptRate)})`,
}

const receipts = computed(() => {
  const data = pricing.value
  if (!data) return []
  return [
    { key: 'withoutPassing', title: 'Sem repassar', sale: data.withoutPassing },
    { key: 'addingRates', title: 'Somando as taxas', sale: data.addingRates },
    { key: 'passingOn', title: 'Repassando a taxa', sale: data.passingOn },
  ] as const
})
</script>

<template>
  <section class="space-y-10">
    <div class="max-w-3xl">
      <h1 class="text-4xl leading-tight font-bold tracking-tight">Calculadora do cartão</h1>
      <p class="mt-2 text-lg text-body">
        Veja quanto a maquininha desconta de uma venda parcelada e quanto cobrar para receber o mesmo que à vista.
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
          <span id="parcelas" class="text-sm font-medium">Parcelas</span>
          <Select v-model="installmentsKey">
            <SelectTrigger aria-labelledby="parcelas" class="h-9! w-full bg-card shadow-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="n in INSTALLMENT_OPTIONS" :key="n" :value="String(n)">{{ n }}x</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-1.5">
          <label for="taxa" class="text-sm font-medium">Taxa da maquininha</label>
          <div class="relative">
            <Input
              id="taxa"
              v-model="mdrText"
              inputmode="decimal"
              autocomplete="off"
              placeholder="0"
              class="pr-8 text-right figure"
              :aria-invalid="!!fieldErrors.mdr"
              aria-describedby="taxa-ajuda"
            />
            <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">%</span>
          </div>
          <p id="taxa-ajuda" class="text-xs" :class="fieldErrors.mdr ? 'text-destructive' : 'text-muted-foreground'">
            {{ fieldErrors.mdr ?? 'Taxa do crédito parcelado nesse número de parcelas.' }}
          </p>
        </div>

        <div class="space-y-1.5">
          <label for="antecipacao" class="flex items-center gap-1 text-sm font-medium">
            Antecipação ao mês
            <InfoTip :text="INFO.anticipation" />
          </label>
          <div class="relative">
            <Input
              id="antecipacao"
              v-model="anticipationText"
              inputmode="decimal"
              autocomplete="off"
              placeholder="0"
              class="pr-8 text-right figure"
              :aria-invalid="!!fieldErrors.anticipation"
              aria-describedby="antecipacao-ajuda"
            />
            <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">%</span>
          </div>
          <p
            id="antecipacao-ajuda"
            class="text-xs"
            :class="fieldErrors.anticipation ? 'text-destructive' : 'text-muted-foreground'"
          >
            {{ fieldErrors.anticipation ?? 'Para receber tudo de uma vez. Deixe em branco se recebe parcela a parcela.' }}
          </p>
        </div>

        <p class="border-t pt-4 text-xs text-muted-foreground">
          As taxas ficam salvas neste navegador. Troque pelas da sua maquininha.
        </p>
      </Card>

      <div class="min-w-0 space-y-10">
        <div aria-live="polite">
        <Card v-if="error" class="flex-row items-start gap-3 bg-destructive-soft p-5 text-destructive shadow-none ring-0">
          <PhWarning :size="20" class="shrink-0" aria-hidden="true" />
          <p>{{ error }} Confira as taxas ou escolha menos parcelas.</p>
        </Card>

        <Card v-else-if="!pricing" class="border border-dashed bg-muted/40 p-6 text-body shadow-none ring-0">
          Digite o valor à vista para ver quanto a maquininha desconta e quanto cobrar no cartão.
        </Card>

        <div v-else class="grid gap-3 md:grid-cols-2">
            <Card class="gap-1 border-destructive/30 bg-destructive-soft p-5 shadow-none ring-0">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm text-body">
                  Cobrando {{ formatCurrency(pricing.cashPrice) }} em {{ pricing.installments }}x sem repassar, você perde
                </p>
                <InfoTip :text="INFO.loss" class="-mt-1 -mr-2 shrink-0" />
              </div>
              <p class="figure text-4xl font-bold text-destructive">
                {{ pricing.withoutPassing.loss >= LOSS_TOLERANCE ? formatCurrency(pricing.withoutPassing.loss) : formatCurrency(0) }}
              </p>
              <p class="text-sm text-body">
                A maquininha fica com {{ formatRate(pricing.keptRate) }} da venda e você recebe
                {{ formatCurrency(pricing.withoutPassing.received) }}.
              </p>
            </Card>

            <Card class="gap-1 bg-accent p-5 shadow-none ring-0">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm text-body">Para receber {{ formatCurrency(pricing.cashPrice) }}, cobre no cartão</p>
                <InfoTip :text="INFO.charge" class="-mt-1 -mr-2 shrink-0" />
              </div>
              <p class="figure text-4xl font-bold text-accent-foreground">{{ formatCurrency(pricing.passingOn.charge) }}</p>
              <p class="text-sm text-body">
                {{ pricing.installments }}x de {{ formatCurrency(pricing.passingOn.installment) }}, um acréscimo de
                {{ formatPercent(pricing.passingOn.markup) }} sobre o valor à vista.
              </p>
            </Card>
        </div>
        </div>

        <template v-if="pricing">
          <section aria-labelledby="comparacao" class="space-y-4">
            <div>
              <h2 id="comparacao" class="text-2xl font-semibold tracking-tight">A mesma venda de três jeitos</h2>
              <p class="text-muted-foreground">
                Somar as taxas ao preço parece repassar, mas a taxa é descontada do valor maior e ainda falta dinheiro.
              </p>
            </div>
            <ul class="grid gap-6 md:grid-cols-3">
              <li v-for="receipt in receipts" :key="receipt.key" class="drop-shadow-[0_14px_20px_rgb(8_6_28/0.14)]">
                <CardReceipt
                  :title="receipt.title"
                  :rule="ruleOf[receipt.key]()"
                  :sale="receipt.sale"
                  :installments="pricing.installments"
                  :mdr="pricing.rates.mdr"
                  :anticipation="pricing.anticipationRate"
                />
              </li>
            </ul>
          </section>

        </template>

        <section v-if="table.length" aria-labelledby="todas-parcelas" class="space-y-3">
          <div>
            <h2 id="todas-parcelas" class="text-2xl font-semibold tracking-tight">De 1x a {{ table.length }}x</h2>
            <p class="text-muted-foreground">
              Quanto mais parcelas, maior a antecipação. Clique em uma linha para ver o detalhe.
            </p>
          </div>
          <Card class="gap-0 py-0">
            <Table>
              <TableHeader class="bg-muted/60">
                <TableRow>
                  <TableHead class="px-3">Parcelas</TableHead>
                  <TableHead class="px-3 text-right">Cobrar no cartão</TableHead>
                  <TableHead class="px-3 text-right">Valor da parcela</TableHead>
                  <TableHead class="px-3 text-right">Acréscimo</TableHead>
                  <TableHead class="px-3 text-right">Fica com a maquininha</TableHead>
                  <TableHead class="px-3 text-right">Perde sem repassar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody class="tabular-nums">
                <TableRow
                  v-for="row in table"
                  :key="row.installments"
                  class="cursor-pointer"
                  :class="row.installments === installments && 'bg-accent/50 hover:bg-accent/60'"
                  @click="installments = row.installments"
                >
                  <TableCell class="px-3 py-2 font-medium">
                    <button
                      type="button"
                      class="rounded-sm"
                      :aria-pressed="row.installments === installments"
                      @click.stop="installments = row.installments"
                    >
                      {{ row.installments }}x
                    </button>
                  </TableCell>
                  <TableCell class="px-3 py-2 text-right font-medium">{{ formatCurrency(row.passingOn.charge) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatCurrency(row.passingOn.installment) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatPercent(row.passingOn.markup) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right">{{ formatRate(row.keptRate) }}</TableCell>
                  <TableCell class="px-3 py-2 text-right text-destructive">
                    {{ formatCurrency(row.withoutPassing.loss) }}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </section>
      </div>
    </div>
  </section>
</template>
