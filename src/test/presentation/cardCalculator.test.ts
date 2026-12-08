import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import CardReceipt from '@/presentation/components/CardReceipt.vue'
import SegmentedControl from '@/presentation/components/SegmentedControl.vue'
import { Checkbox } from '@/presentation/components/ui/checkbox'
import CardCalculatorPage from '@/presentation/pages/CardCalculatorPage.vue'
import { mountWithProviders } from './mountWithProviders'

beforeEach(() => localStorage.clear())

const squash = (text: string) => text.replace(/\s+/g, '')

async function mountCalculator(cash = '1000') {
  const page = mountWithProviders(CardCalculatorPage)
  await page.get('#valor-a-vista').setValue(cash)
  await flushPromises()
  return page
}

async function openDetails(page: Awaited<ReturnType<typeof mountCalculator>>) {
  await page.get('button[aria-controls]').trigger('click')
  await flushPromises()
}

async function useFreeRate(page: Awaited<ReturnType<typeof mountCalculator>>, rate?: string) {
  page.getComponent(Checkbox).vm.$emit('update:modelValue', true)
  await flushPromises()
  if (rate !== undefined) await page.get('#taxa').setValue(rate)
  await flushPromises()
}

describe('CardCalculatorPage', () => {
  it('começa com a taxa da maquininha em 12x, sem taxa livre', async () => {
    const page = await mountCalculator()
    expect(page.find('#taxa').exists()).toBe(false)
    const text = squash(page.text())
    expect(text).toContain(squash('Cobrando R$ 1.000,00 em 12x sem repassar a taxa, você perde R$ 131,00'))
    expect(text).toContain(squash('Para receber R$ 1.000,00, cobre em 12x R$ 1.150,75'))
    expect(text).toContain(squash('12x de R$ 95,90'))
  })

  it('guarda os cupons e a tabela num painel de visão detalhada, fechado no início', async () => {
    const page = await mountCalculator()
    const trigger = page.get('button[aria-controls]')
    expect(trigger.text()).toContain('Visão detalhada')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(page.findComponent(CardReceipt).exists()).toBe(false)
    expect(page.find('#todas-opcoes').exists()).toBe(false)

    await openDetails(page)
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(page.findAllComponents(CardReceipt)).toHaveLength(3)
  })

  it('compara os três jeitos de cobrar, e só o repasse recebe tudo', async () => {
    const page = await mountCalculator()
    await openDetails(page)
    const receipts = page.findAllComponents(CardReceipt).map((receipt) => squash(receipt.text()))
    expect(receipts[0]).toContain(squash('Perde R$ 131,00'))
    expect(receipts[1]).toContain(squash('Cliente paga R$ 1.131,00'))
    expect(receipts[1]).toContain(squash('Perde R$ 17,16'))
    expect(receipts[2]).toContain(squash('Recebe tudo'))
  })

  it('lista débito e crédito de 1x a 21x e troca a forma de pagamento pela tabela', async () => {
    const page = await mountCalculator()
    await openDetails(page)
    const rows = page.findAll('tbody tr')
    expect(rows).toHaveLength(22)
    expect(squash(rows[0]!.text())).toContain(squash('Débito 1,35%'))

    await rows[0]!.get('button').trigger('click')
    expect(squash(page.text())).toContain(squash('Cobrando R$ 1.000,00 no débito sem repassar a taxa, você perde R$ 13,50'))
    expect(page.findComponent(CardReceipt).text()).not.toContain('1x de')
  })

  it('usa as taxas do link de pagamento', async () => {
    const page = await mountCalculator()
    await openDetails(page)
    page.getComponent(SegmentedControl).vm.$emit('update:modelValue', 'link')
    await flushPromises()
    expect(squash(page.text())).toContain(squash('você perde R$ 136,00'))
    expect(page.get('#todas-opcoes').text()).toContain('Link de pagamento')
  })

  it('com taxa livre, parte da taxa da tabela, usa a digitada e esconde a tabela de opções', async () => {
    const page = await mountCalculator()
    await openDetails(page)
    await useFreeRate(page)
    expect((page.get('#taxa').element as HTMLInputElement).value).toBe('13,10')

    await page.get('#taxa').setValue('10')
    await flushPromises()
    expect(squash(page.text())).toContain(squash('você perde R$ 100,00'))
    expect(page.find('#todas-opcoes').exists()).toBe(false)
  })

  it('aponta valores inválidos e taxas que levam toda a venda', async () => {
    const empty = await mountCalculator('')
    expect(squash(empty.text())).toContain(squash('Digite o valor à vista'))
    expect(squash(empty.text())).toContain(squash('13,10% em crédito 12x'))
    expect(empty.findComponent(CardReceipt).exists()).toBe(false)

    const invalid = await mountCalculator('abc')
    expect(invalid.get('#valor-a-vista').attributes('aria-invalid')).toBe('true')

    const page = await mountCalculator()
    await useFreeRate(page, 'x')
    expect(page.get('#taxa-ajuda').text()).toContain('Digite a taxa em %')
    await page.get('#taxa').setValue('100')
    await flushPromises()
    expect(page.text()).toContain('fica com todo o valor da venda')
  })

  it('arruma o valor ao sair do campo e guarda as escolhas de taxa no navegador', async () => {
    const page = await mountCalculator('1250,9')
    await page.get('#valor-a-vista').trigger('blur')
    expect((page.get('#valor-a-vista').element as HTMLInputElement).value).toBe('1.250,90')
    await useFreeRate(page, '4,2')

    const again = mountWithProviders(CardCalculatorPage)
    expect((again.get('#taxa').element as HTMLInputElement).value).toBe('4,2')
  })
})
