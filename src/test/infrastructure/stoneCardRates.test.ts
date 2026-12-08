import { describe, expect, it } from 'vitest'
import { MAX_INSTALLMENTS } from '@/domain/card'
import { STONE_CARD_RATES } from '@/infrastructure/stoneCardRates'

describe('STONE_CARD_RATES', () => {
  it('traz débito e crédito de 1x a 21x para a maquininha e o link de pagamento', () => {
    expect(STONE_CARD_RATES.map((table) => table.label)).toEqual(['Maquininha', 'Link de pagamento'])
    for (const table of STONE_CARD_RATES) expect(table.credit).toHaveLength(MAX_INSTALLMENTS)
  })

  it('guarda as taxas em frações, como no painel da Stone', () => {
    const [machine, link] = STONE_CARD_RATES
    expect(machine!.debit).toBe(0.0135)
    expect(machine!.credit[0]).toBe(0.0354)
    expect(machine!.credit[11]).toBe(0.131)
    expect(link!.credit[20]).toBe(0.2074)
  })

  it('cobra 0,5 ponto a mais no link de pagamento em todas as opções', () => {
    const [machine, link] = STONE_CARD_RATES
    expect(link!.debit - machine!.debit).toBeCloseTo(0.005, 10)
    link!.credit.forEach((rate, i) => expect(rate - machine!.credit[i]!).toBeCloseTo(0.005, 10))
  })
})
