import type { CardRateTable } from '@/domain/card'

const percent = (values: readonly number[]) => values.map((value) => Math.round(value * 100) / 10000)

/** Taxas da Stone para a bandeira Mastercard. Atualize aqui quando o contrato mudar. */
export const STONE_CARD_RATES: readonly CardRateTable[] = [
  {
    id: 'machine',
    label: 'Maquininha',
    settlement: 'Taxas da Stone na maquininha, bandeira Mastercard, com recebimento no mesmo dia.',
    debit: 0.0135,
    credit: percent([
      3.54, 5.23, 5.24, 7.19, 8.04, 8.14, 9.9, 10.64, 10.84, 11.59, 12.34, 13.1, 14.04, 14.84, 15.64, 16.39, 17.19,
      17.99, 18.74, 19.49, 20.24,
    ]),
  },
  {
    id: 'link',
    label: 'Link de pagamento',
    settlement: 'Taxas da Stone no link de pagamento, bandeira Mastercard, com recebimento no dia seguinte.',
    debit: 0.0185,
    credit: percent([
      4.04, 5.73, 5.74, 7.69, 8.54, 8.64, 10.4, 11.14, 11.34, 12.09, 12.84, 13.6, 14.54, 15.34, 16.14, 16.89, 17.69,
      18.49, 19.24, 19.99, 20.74,
    ]),
  },
]
