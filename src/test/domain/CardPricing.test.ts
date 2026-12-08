import { describe, expect, it } from 'vitest'
import { compareCardPricing, MAX_INSTALLMENTS } from '@/domain/card'
import { DomainError } from '@/domain/shared'

describe('compareCardPricing', () => {
  it('mostra quanto a lojista perde cobrando o valor à vista no cartão', () => {
    const { withoutPassing } = compareCardPricing(1000, 0.131, 12)
    expect(withoutPassing.charge).toBe(1000)
    expect(withoutPassing.fee).toBeCloseTo(131, 6)
    expect(withoutPassing.received).toBeCloseTo(869, 6)
    expect(withoutPassing.loss).toBeCloseTo(131, 6)
    expect(withoutPassing.installment).toBeCloseTo(83.333, 3)
  })

  it('repassa dividindo pelo que sobra da taxa, para receber o valor à vista', () => {
    const { passingOn } = compareCardPricing(1000, 0.131, 12)
    expect(passingOn.charge).toBe(1150.75)
    expect(passingOn.installment).toBeCloseTo(95.9, 2)
    expect(passingOn.received).toBeGreaterThanOrEqual(1000)
    expect(passingOn.received - 1000).toBeLessThan(0.01)
    expect(passingOn.loss).toBe(0)
    expect(passingOn.markup).toBeCloseTo(0.15075, 5)
  })

  it('mostra que somar a taxa ao preço ainda deixa a lojista no prejuízo', () => {
    const { addingRate } = compareCardPricing(1000, 0.131, 12)
    expect(addingRate.charge).toBe(1131)
    expect(addingRate.received).toBeCloseTo(982.839, 3)
    expect(addingRate.loss).toBeCloseTo(17.161, 3)
  })

  it('arredonda meio centavo para cima mesmo quando o ponto flutuante fica logo abaixo', () => {
    // 265 × 1,131 = 299,715, que em ponto flutuante vira 299,71499999…
    expect(compareCardPricing(265, 0.131, 12).addingRate.charge).toBe(299.72)
  })

  it('trabalha com o valor à vista em centavos', () => {
    const sale = compareCardPricing(10.555, 0.1, 1)
    expect(sale.cashPrice).toBe(10.56)
    expect(sale.withoutPassing.charge).toBe(10.56)
    expect(() => compareCardPricing(0.004, 0.1, 1)).toThrow('valor à vista')
  })

  it('sem taxa, cobrar no cartão é igual ao à vista', () => {
    const sale = compareCardPricing(99.9, 0, 3)
    expect(sale.passingOn.charge).toBe(99.9)
    expect(sale.withoutPassing.loss).toBe(0)
  })

  it.each([
    [0, 0.05, 1, 'valor à vista'],
    [Number.NaN, 0.05, 1, 'valor à vista'],
    [100, -0.01, 1, 'taxa'],
    [100, Number.NaN, 1, 'taxa'],
    [100, 1, 1, 'fica com todo o valor'],
    [100, 0.05, 0, 'parcelas'],
    [100, 0.05, MAX_INSTALLMENTS + 1, 'parcelas'],
    [100, 0.05, 2.5, 'parcelas'],
  ])('recusa R$ %s com taxa %s em %sx', (cash, rate, installments, message) => {
    expect(() => compareCardPricing(cash, rate, installments)).toThrow(DomainError)
    expect(() => compareCardPricing(cash, rate, installments)).toThrow(message)
  })
})
