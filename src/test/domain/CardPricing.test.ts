import { describe, expect, it } from 'vitest'
import { compareAllInstallments, compareCardPricing, MAX_INSTALLMENTS } from '@/domain/card'
import { DomainError } from '@/domain/shared'

const rates = { mdr: 0.035, anticipation: 0.018 }

describe('compareCardPricing', () => {
  it('cobra a antecipação pelo prazo médio das parcelas, sobre o valor líquido da taxa', () => {
    const sale = compareCardPricing(1000, rates, 12)
    expect(sale.anticipationRate).toBeCloseTo(0.018 * 6.5)
    expect(sale.keptRate).toBeCloseTo(1 - 0.965 * 0.883)
  })

  it('mostra quanto a lojista perde cobrando o valor à vista no parcelado', () => {
    const { withoutPassing } = compareCardPricing(1000, rates, 12)
    expect(withoutPassing.charge).toBe(1000)
    expect(withoutPassing.mdrFee).toBe(35)
    expect(withoutPassing.anticipationFee).toBeCloseTo(112.905, 3)
    expect(withoutPassing.received).toBeCloseTo(852.095, 3)
    expect(withoutPassing.loss).toBeCloseTo(147.905, 3)
  })

  it('repassa dividindo pelo que sobra, para receber o valor à vista', () => {
    const { passingOn, cashPrice } = compareCardPricing(1000, rates, 12)
    expect(passingOn.charge).toBe(1173.58)
    expect(passingOn.installment).toBeCloseTo(97.8, 2)
    expect(passingOn.received).toBeGreaterThanOrEqual(cashPrice)
    expect(passingOn.received - cashPrice).toBeLessThan(0.01)
    expect(passingOn.loss).toBe(0)
    expect(passingOn.markup).toBeCloseTo(0.17358, 5)
  })

  it('mostra que somar as taxas ao preço ainda deixa a lojista no prejuízo', () => {
    const { addingRates } = compareCardPricing(1000, rates, 12)
    expect(addingRates.charge).toBe(1152)
    expect(addingRates.received).toBeCloseTo(981.613, 3)
    expect(addingRates.loss).toBeGreaterThan(0)
  })

  it('em 1x antecipa um mês, e sem antecipação desconta só a taxa', () => {
    expect(compareCardPricing(100, rates, 1).anticipationRate).toBeCloseTo(0.018)
    const sale = compareCardPricing(100, { mdr: 0.05, anticipation: 0 }, 10)
    expect(sale.passingOn.charge).toBe(105.27)
    expect(sale.withoutPassing.anticipationFee).toBe(0)
    expect(sale.addingRates.charge).toBe(105)
  })

  it('sem taxas, o parcelado é igual ao à vista', () => {
    const sale = compareCardPricing(99.9, { mdr: 0, anticipation: 0 }, 3)
    expect(sale.passingOn.charge).toBe(99.9)
    expect(sale.withoutPassing.loss).toBe(0)
  })

  it.each([
    [0, rates, 1, 'valor à vista'],
    [Number.NaN, rates, 1, 'valor à vista'],
    [100, { mdr: -0.01, anticipation: 0 }, 1, 'taxa'],
    [100, { mdr: 0, anticipation: Number.NaN }, 1, 'antecipação'],
    [100, rates, 0, 'parcelas'],
    [100, rates, MAX_INSTALLMENTS + 1, 'parcelas'],
    [100, rates, 2.5, 'parcelas'],
    [100, { mdr: 0.5, anticipation: 0.12 }, 18, 'fica com todo o valor'],
    [100, { mdr: 1, anticipation: 0 }, 1, 'fica com todo o valor'],
  ])('recusa %s com taxas %o em %sx', (cash, invalid, installments, message) => {
    expect(() => compareCardPricing(cash, invalid, installments)).toThrow(DomainError)
    expect(() => compareCardPricing(cash, invalid, installments)).toThrow(message)
  })
})

describe('compareAllInstallments', () => {
  it('compara de 1x a 18x, com a perda crescendo a cada parcela', () => {
    const all = compareAllInstallments(1000, rates)
    expect(all.map((sale) => sale.installments)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1))
    const losses = all.map((sale) => sale.withoutPassing.loss)
    expect(losses).toEqual([...losses].sort((a, b) => a - b))
  })

  it('para nas parcelas em que as taxas consomem toda a venda', () => {
    expect(compareAllInstallments(1000, { mdr: 0.1, anticipation: 0.12 }).map((sale) => sale.installments)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ])
  })
})
