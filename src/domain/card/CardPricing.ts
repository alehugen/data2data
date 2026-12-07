import { DomainError } from '@/domain/shared'

export const MAX_INSTALLMENTS = 18

/** Taxas da maquininha, em frações (0,035 = 3,5%). */
export interface CardRates {
  /** Taxa do crédito parcelado (MDR), descontada do valor cobrado. */
  readonly mdr: number
  /** Antecipação ao mês, descontada do que sobra da taxa pelo prazo médio das parcelas. */
  readonly anticipation: number
}

export interface CardSale {
  /** Valor cobrado do cliente no cartão. */
  readonly charge: number
  readonly installment: number
  readonly mdrFee: number
  readonly anticipationFee: number
  readonly received: number
  /** Quanto falta para receber o valor à vista (zero quando recebe tudo). */
  readonly loss: number
  /** Acréscimo do valor cobrado sobre o valor à vista. */
  readonly markup: number
}

export interface CardPricing {
  readonly cashPrice: number
  readonly installments: number
  readonly rates: CardRates
  /** Antecipação total do parcelamento: antecipação ao mês × prazo médio das parcelas. */
  readonly anticipationRate: number
  /** Parte do valor cobrado que fica com a maquininha. */
  readonly keptRate: number
  /** Cobra o valor à vista dividido nas parcelas. */
  readonly withoutPassing: CardSale
  /** Soma as taxas ao valor à vista, o erro mais comum ao repassar. */
  readonly addingRates: CardSale
  /** Divide o valor à vista pelo que sobra depois das taxas. */
  readonly passingOn: CardSale
}

const ceilCents = (value: number) => Math.ceil(Math.round(value * 1e6) / 1e4) / 100
const roundCents = (value: number) => Math.round(value * 100) / 100
const isRate = (value: number) => Number.isFinite(value) && value >= 0

export function compareCardPricing(cashPrice: number, rates: CardRates, installments: number): CardPricing {
  if (!Number.isFinite(cashPrice) || cashPrice <= 0) throw new DomainError('Informe um valor à vista maior que zero.')
  if (!isRate(rates.mdr)) throw new DomainError('Informe uma taxa da maquininha de zero ou mais.')
  if (!isRate(rates.anticipation)) throw new DomainError('Informe uma antecipação de zero ou mais.')
  if (!Number.isInteger(installments) || installments < 1 || installments > MAX_INSTALLMENTS) {
    throw new DomainError(`Escolha de 1 a ${MAX_INSTALLMENTS} parcelas.`)
  }

  const anticipationRate = rates.anticipation * ((installments + 1) / 2)
  if (rates.mdr >= 1 || anticipationRate >= 1) {
    throw new DomainError(`Com essas taxas, a maquininha fica com todo o valor da venda em ${installments}x.`)
  }

  const sale = (charge: number): CardSale => {
    const mdrFee = charge * rates.mdr
    const anticipationFee = (charge - mdrFee) * anticipationRate
    const received = charge - mdrFee - anticipationFee
    return {
      charge,
      installment: charge / installments,
      mdrFee,
      anticipationFee,
      received,
      loss: Math.max(cashPrice - received, 0),
      markup: charge / cashPrice - 1,
    }
  }
  const kept = 1 - (1 - rates.mdr) * (1 - anticipationRate)

  return {
    cashPrice,
    installments,
    rates,
    anticipationRate,
    keptRate: kept,
    withoutPassing: sale(cashPrice),
    addingRates: sale(roundCents(cashPrice * (1 + rates.mdr + anticipationRate))),
    passingOn: sale(ceilCents(cashPrice / (1 - kept))),
  }
}

/** Compara todos os parcelamentos possíveis, parando quando as taxas consomem a venda. */
export function compareAllInstallments(cashPrice: number, rates: CardRates): CardPricing[] {
  const all: CardPricing[] = []
  for (let installments = 1; installments <= MAX_INSTALLMENTS; installments++) {
    const anticipationRate = rates.anticipation * ((installments + 1) / 2)
    if (anticipationRate >= 1) break
    all.push(compareCardPricing(cashPrice, rates, installments))
  }
  return all
}
