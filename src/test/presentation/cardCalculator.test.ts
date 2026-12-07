import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import CardReceipt from '@/presentation/components/CardReceipt.vue'
import CardCalculatorPage from '@/presentation/pages/CardCalculatorPage.vue'
import { mountWithProviders } from './mountWithProviders'

beforeEach(() => localStorage.clear())

async function mountCalculator({ cash = '1000', mdr = '5', anticipation = '' } = {}) {
  const page = mountWithProviders(CardCalculatorPage)
  await page.get('#valor-a-vista').setValue(cash)
  await page.get('#taxa').setValue(mdr)
  await page.get('#antecipacao').setValue(anticipation)
  await flushPromises()
  return page
}

const normalize = (text: string) => text.replace(/\s+/g, '')

describe('CardCalculatorPage', () => {
  it('mostra quanto a lojista perde sem repassar e quanto cobrar para receber o valor à vista', async () => {
    const page = await mountCalculator()
    const text = normalize(page.text())
    expect(text).toContain('CobrandoR$1.000,00em12xsemrepassar,vocêperdeR$50,00')
    expect(text).toContain('ParareceberR$1.000,00,cobrenocartãoR$1.052,64')
    expect(text).toContain('12xdeR$87,72')
  })

  it('compara os três jeitos de cobrar, e só o repasse recebe tudo', async () => {
    const page = await mountCalculator()
    const stamps = page.findAllComponents(CardReceipt).map((receipt) => normalize(receipt.text()))
    expect(stamps[0]).toContain('PerdeR$50,00')
    expect(stamps[1]).toContain('ClientepagaR$1.050,00')
    expect(stamps[1]).toContain('PerdeR$2,50')
    expect(stamps[2]).toContain('Recebetudo')
  })

  it('soma a antecipação pelo prazo médio e troca o parcelamento pela tabela', async () => {
    const page = await mountCalculator({ anticipation: '2' })
    const rows = page.findAll('tbody tr')
    expect(rows).toHaveLength(18)

    await rows[2]!.get('button').trigger('click')
    expect(page.get('tbody tr:nth-child(3) button').attributes('aria-pressed')).toBe('true')
    expect(normalize(page.text())).toContain('em3xsemrepassar,vocêperdeR$88,00')
  })

  it('pede o valor à vista e aponta valores inválidos', async () => {
    const empty = await mountCalculator({ cash: '' })
    expect(normalize(empty.text())).toContain('Digiteovaloràvista')
    expect(empty.findComponent(CardReceipt).exists()).toBe(false)

    const invalid = await mountCalculator({ cash: 'abc', mdr: '-1' })
    expect(invalid.get('#valor-a-vista').attributes('aria-invalid')).toBe('true')
    expect(normalize(invalid.text())).toContain('Digiteumvalormaiorquezero')
    expect(normalize(invalid.get('#taxa-ajuda').text())).toContain('Digiteataxaem%')
  })

  it('avisa quando as taxas consomem toda a venda', async () => {
    const page = await mountCalculator({ mdr: '50', anticipation: '20' })
    expect(normalize(page.text())).toContain('amaquininhaficacomtodoovalordavendaem12x')
    expect(page.findAll('tbody tr')).toHaveLength(8)
  })

  it('arruma o valor ao sair do campo e guarda as taxas no navegador', async () => {
    const page = await mountCalculator({ cash: '1250,9', mdr: '4,2', anticipation: '1,5' })
    await page.get('#valor-a-vista').trigger('blur')
    expect((page.get('#valor-a-vista').element as HTMLInputElement).value).toBe('1.250,90')

    const again = mountWithProviders(CardCalculatorPage)
    expect((again.get('#taxa').element as HTMLInputElement).value).toBe('4,2')
    expect((again.get('#antecipacao').element as HTMLInputElement).value).toBe('1,5')
  })
})
