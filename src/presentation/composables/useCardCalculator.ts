import { computed, ref, watch } from 'vue'
import { compareAllInstallments, compareCardPricing, MAX_INSTALLMENTS, type CardRates } from '@/domain/card'
import { DomainError, parseNumber } from '@/domain/shared'
import { formatDecimal } from '@/presentation/format'

const STORAGE_KEY = 'data2data:card-rates'
const DEFAULT_RATES = { mdr: '3,49', anticipation: '1,99' }

export const INSTALLMENT_OPTIONS = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1)

function readRates(): typeof DEFAULT_RATES {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<typeof DEFAULT_RATES> | null
    return {
      mdr: typeof stored?.mdr === 'string' ? stored.mdr : DEFAULT_RATES.mdr,
      anticipation: typeof stored?.anticipation === 'string' ? stored.anticipation : DEFAULT_RATES.anticipation,
    }
  } catch {
    return { ...DEFAULT_RATES }
  }
}

const parseRate = (text: string) => (text.trim() ? parseNumber(text, 'br') / 100 : 0)

export function useCardCalculator() {
  const stored = readRates()
  const cashText = ref('1.000,00')
  const mdrText = ref(stored.mdr)
  const anticipationText = ref(stored.anticipation)
  const installments = ref(12)

  watch([mdrText, anticipationText], ([mdr, anticipation]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ mdr, anticipation }))
    } catch {
    }
  })

  const cashPrice = computed(() => (cashText.value.trim() ? parseNumber(cashText.value, 'br') : Number.NaN))
  const rates = computed<CardRates>(() => ({ mdr: parseRate(mdrText.value), anticipation: parseRate(anticipationText.value) }))

  const fieldErrors = computed(() => {
    const invalidRate = (value: number) => !Number.isFinite(value) || value < 0
    return {
      cash:
        cashText.value.trim() && !(cashPrice.value > 0) ? 'Digite um valor maior que zero, como 1.250,90.' : null,
      mdr: invalidRate(rates.value.mdr) ? 'Digite a taxa em %, como 3,49.' : null,
      anticipation: invalidRate(rates.value.anticipation) ? 'Digite a taxa em %, como 1,99, ou deixe em branco.' : null,
    }
  })
  const canCompute = computed(
    () => cashPrice.value > 0 && !fieldErrors.value.mdr && !fieldErrors.value.anticipation,
  )

  const result = computed(() => {
    if (!canCompute.value) return { pricing: null, error: null }
    try {
      return { pricing: compareCardPricing(cashPrice.value, rates.value, installments.value), error: null }
    } catch (error) {
      if (error instanceof DomainError) return { pricing: null, error: error.message }
      throw error
    }
  })

  const table = computed(() => (canCompute.value ? compareAllInstallments(cashPrice.value, rates.value) : []))

  function tidyCash() {
    if (cashPrice.value > 0) cashText.value = formatDecimal(cashPrice.value)
  }

  return {
    cashText,
    mdrText,
    anticipationText,
    installments,
    fieldErrors,
    pricing: computed(() => result.value.pricing),
    error: computed(() => result.value.error),
    table,
    tidyCash,
  }
}
