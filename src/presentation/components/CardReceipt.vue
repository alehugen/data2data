<script setup lang="ts">
import type { CardSale } from '@/domain/card'
import { formatCurrency, formatRate } from '@/presentation/format'

const props = defineProps<{
  title: string
  rule: string
  sale: CardSale
  installments: number
  mdr: number
  anticipation: number
}>()

const LOSS_TOLERANCE = 0.005
const losing = () => props.sale.loss >= LOSS_TOLERANCE
</script>

<template>
  <article class="receipt-edge flex h-full flex-col bg-paper px-5 pt-5 pb-9 font-receipt text-sm leading-snug text-paper-ink">
    <header class="border-b-2 border-dashed border-paper-rule pb-3 text-center">
      <h3 class="font-bold tracking-wide uppercase">{{ title }}</h3>
      <p class="text-xs">{{ rule }}</p>
    </header>

    <dl class="mt-3 space-y-1.5 tabular-nums">
      <div class="flex items-baseline gap-1.5">
        <dt>Cliente paga</dt>
        <span class="min-w-3 flex-1 border-b-2 border-dotted border-paper-rule/70" aria-hidden="true" />
        <dd class="font-bold">{{ formatCurrency(sale.charge) }}</dd>
      </div>
      <p class="text-right text-xs">{{ installments }}x de {{ formatCurrency(sale.installment) }}</p>
      <div class="flex items-baseline gap-1.5">
        <dt class="whitespace-nowrap">Taxa {{ formatRate(mdr) }}</dt>
        <span class="min-w-3 flex-1 border-b-2 border-dotted border-paper-rule/70" aria-hidden="true" />
        <dd class="text-paper-loss">−{{ formatCurrency(sale.mdrFee) }}</dd>
      </div>
      <div v-if="anticipation" class="flex items-baseline gap-1.5">
        <dt class="whitespace-nowrap"><abbr title="Antecipação" class="no-underline">Antecip.</abbr> {{ formatRate(anticipation) }}</dt>
        <span class="min-w-3 flex-1 border-b-2 border-dotted border-paper-rule/70" aria-hidden="true" />
        <dd class="text-paper-loss">−{{ formatCurrency(sale.anticipationFee) }}</dd>
      </div>
    </dl>

    <div class="mt-auto pt-4">
      <div class="border-t-2 border-dashed border-paper-rule pt-3 text-center">
        <p>Você recebe</p>
        <p class="text-2xl font-bold tracking-tight tabular-nums">{{ formatCurrency(sale.received) }}</p>
        <p
          class="mt-2 inline-block -rotate-3 border-[3px] px-2.5 py-0.5 font-bold tracking-wider uppercase"
          :class="losing() ? 'border-paper-loss text-paper-loss' : 'border-paper-gain text-paper-gain'"
        >
          {{ losing() ? `Perde ${formatCurrency(sale.loss)}` : 'Recebe tudo' }}
        </p>
      </div>
    </div>
  </article>
</template>
