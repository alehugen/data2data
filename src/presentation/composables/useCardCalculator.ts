import { computed, ref, watch } from 'vue'
import { compareCardPricing, MAX_INSTALLMENTS, type CardPricing, type CardRateTable } from '@/domain/card'
import { DomainError, parseNumber } from '@/domain/shared'
import { container } from '@/infrastructure/container'
import { formatDecimal } from '@/presentation/format'

const STORAGE_KEY = 'data2data:card-calculator'
const DEBIT = 'debito'

export interface PaymentOption {
  key: string
  label: string
  /** Como a forma de pagamento aparece numa frase: "no débito", "em 12x". */
  phrase: string
  installments: number
}

export const PAYMENT_OPTIONS: readonly PaymentOption[] = [
  { key: DEBIT, label: 'Débito', phrase: 'no débito', installments: 1 },
  { key: '1', label: 'Crédito à vista', phrase: 'no crédito à vista', installments: 1 },
  ...Array.from({ length: MAX_INSTALLMENTS - 1 }, (_, i) => ({
    key: String(i + 2),
    label: `Crédito ${i + 2}x`,
    phrase: `em ${i + 2}x`,
    installments: i + 2,
  })),
]

const rateOf = (table: CardRateTable, option: PaymentOption) =>
  option.key === DEBIT ? table.debit : (table.credit[option.installments - 1] ?? Number.NaN)

interface Settings {
  freeRate: boolean
  tableId: string
  rateText: string
}

function readSettings(tables: readonly CardRateTable[]): Settings {
  const defaults = { freeRate: false, tableId: tables[0]!.id, rateText: '' }
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Settings> | null
    return {
      freeRate: typeof stored?.freeRate === 'boolean' ? stored.freeRate : defaults.freeRate,
      tableId: tables.some((table) => table.id === stored?.tableId) ? stored!.tableId! : defaults.tableId,
      rateText: typeof stored?.rateText === 'string' ? stored.rateText : defaults.rateText,
    }
  } catch {
    return defaults
  }
}

export function useCardCalculator(tables: readonly CardRateTable[] = container.cardRateTables) {
  const settings = readSettings(tables)
  const cashText = ref('1.000,00')
  const optionKey = ref('12')
  const freeRate = ref(settings.freeRate)
  const tableId = ref(settings.tableId)
  const rateText = ref(settings.rateText)

  watch([freeRate, tableId, rateText], () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ freeRate: freeRate.value, tableId: tableId.value, rateText: rateText.value }),
      )
    } catch {
    }
  })

  const table = computed(() => tables.find((t) => t.id === tableId.value) ?? tables[0]!)
  const option = computed(() => PAYMENT_OPTIONS.find((o) => o.key === optionKey.value) ?? PAYMENT_OPTIONS[0]!)

  // Ao ligar a taxa livre, começa pela taxa da tabela para a lojista só ajustar.
  watch(freeRate, (free) => {
    if (free && !rateText.value.trim()) rateText.value = formatDecimal(rateOf(table.value, option.value) * 100)
  })

  const cashPrice = computed(() => (cashText.value.trim() ? parseNumber(cashText.value, 'br') : Number.NaN))
  const freeRateValue = computed(() => (rateText.value.trim() ? parseNumber(rateText.value, 'br') / 100 : Number.NaN))
  const rate = computed(() => (freeRate.value ? freeRateValue.value : rateOf(table.value, option.value)))

  const fieldErrors = computed(() => ({
    cash: cashText.value.trim() && !(cashPrice.value > 0) ? 'Digite um valor maior que zero, como 1.250,90.' : null,
    rate:
      freeRate.value && !(freeRateValue.value >= 0) ? 'Digite a taxa em %, como 13,10.' : null,
  }))

  const quote = (rateValue: number, installments: number) => {
    try {
      return { pricing: compareCardPricing(cashPrice.value, rateValue, installments), error: null }
    } catch (error) {
      if (error instanceof DomainError) return { pricing: null, error: error.message }
      throw error
    }
  }

  const result = computed(() =>
    cashPrice.value > 0 && !fieldErrors.value.rate
      ? quote(rate.value, option.value.installments)
      : { pricing: null, error: null },
  )

  const options = computed(() =>
    PAYMENT_OPTIONS.map((o) => ({ ...o, rate: freeRate.value ? null : rateOf(table.value, o) })),
  )

  /** Todas as formas de pagamento da tabela escolhida. Com taxa livre, a taxa é uma só e a tabela não se aplica. */
  const rows = computed(() => {
    if (freeRate.value || !(cashPrice.value > 0)) return []
    return PAYMENT_OPTIONS.flatMap((o) => {
      const { pricing } = quote(rateOf(table.value, o), o.installments)
      return pricing ? [{ ...o, pricing: pricing as CardPricing }] : []
    })
  })

  function tidyCash() {
    if (cashPrice.value > 0) cashText.value = formatDecimal(cashPrice.value)
  }

  return {
    tables,
    cashText,
    optionKey,
    freeRate,
    tableId,
    rateText,
    table,
    option,
    options,
    tableRate: computed(() => rateOf(table.value, option.value)),
    fieldErrors,
    pricing: computed(() => result.value.pricing),
    error: computed(() => result.value.error),
    rows,
    tidyCash,
  }
}
