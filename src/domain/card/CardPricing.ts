import { DomainError } from '@/domain/shared'

export const MAX_INSTALLMENTS = 21

/** Taxas de uma forma de recebimento, em frações (0,0354 = 3,54%). */
export interface CardRateTable {
  readonly id: string
  readonly label: string
  readonly settlement: string
  readonly debit: number
  /** Crédito à vista na posição 0, 2x na posição 1, e assim por diante. */
  readonly credit: readonly number[]
}

export interface CardSale {
  /** Valor cobrado do cliente no cartão. */
  readonly charge: number
  readonly installment: number
  readonly fee: number
  readonly received: number
  /** Quanto falta para receber o valor à vista (zero quando recebe tudo). */
  readonly loss: number
  /** Acréscimo do valor cobrado sobre o valor à vista. */
  readonly markup: number
}

export interface CardPricing {
  readonly cashPrice: number
  readonly installments: number
  readonly rate: number
  /** Cobra o valor à vista no cartão. */
  readonly withoutPassing: CardSale
  /** Soma a taxa ao valor à vista, o erro mais comum ao repassar. */
  readonly addingRate: CardSale
  /** Divide o valor à vista pelo que sobra depois da taxa. */
  readonly passingOn: CardSale
}

// Arredonda primeiro para milionésimos para que 299,715 não vire 299,7149999… no ponto flutuante.
const toCentFraction = (value: number) => Math.round(value * 1e6) / 1e4
const ceilCents = (value: number) => Math.ceil(toCentFraction(value)) / 100
const roundCents = (value: number) => Math.round(toCentFraction(value)) / 100

export function compareCardPricing(price: number, rate: number, installments: number): CardPricing {
  const cashPrice = roundCents(price)
  if (!Number.isFinite(cashPrice) || cashPrice <= 0) throw new DomainError('Informe um valor à vista maior que zero.')
  if (!Number.isFinite(rate) || rate < 0) throw new DomainError('Informe uma taxa de zero ou mais.')
  if (rate >= 1) throw new DomainError('Com essa taxa, a maquininha fica com todo o valor da venda.')
  if (!Number.isInteger(installments) || installments < 1 || installments > MAX_INSTALLMENTS) {
    throw new DomainError(`Escolha de 1 a ${MAX_INSTALLMENTS} parcelas.`)
  }

  const sale = (charge: number): CardSale => {
    const fee = charge * rate
    const received = charge - fee
    return {
      charge,
      installment: charge / installments,
      fee,
      received,
      loss: Math.max(cashPrice - received, 0),
      markup: charge / cashPrice - 1,
    }
  }

  return {
    cashPrice,
    installments,
    rate,
    withoutPassing: sale(cashPrice),
    addingRate: sale(roundCents(cashPrice * (1 + rate))),
    passingOn: sale(ceilCents(cashPrice / (1 - rate))),
  }
}
