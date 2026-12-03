import { describe, expect, it } from 'vitest'
import type { ReportDocument } from '@/application'
import { PdfReportWriter, toPdfDefinition } from '@/infrastructure/PdfReportWriter'

const document: ReportDocument = {
  fileName: 'relatorio.pdf',
  title: 'Curva ABC: out/26',
  subtitle: 'Classificação por quantidade',
  blocks: [
    {
      kind: 'shares',
      title: 'Distribuição',
      shares: [
        {
          title: 'Itens',
          total: '4 itens',
          proportional: true,
          segments: [
            { label: 'Classe A', value: 3, text: '75%', color: '#2a78d6' },
            { label: 'Classe B', value: 1, text: '25%', color: '#eb6834' },
          ],
        },
        { title: 'Lucro', total: '-R$ 1', proportional: false, segments: [{ label: 'Classe A', value: -1, text: '-R$ 1', color: '#2a78d6' }] },
      ],
    },
    {
      kind: 'table',
      title: 'Lucro por item',
      columns: [
        { label: 'Item', kind: 'text' },
        { label: 'Classe', kind: 'label' },
        { label: '', kind: 'bar' },
        { label: 'Lucro', kind: 'number' },
      ],
      rows: [
        [{ text: 'Vacina' }, { text: 'A', swatch: '#2a78d6' }, { bar: 30, color: '#2a78d6' }, { text: '30' }],
        [{ text: 'Brinco' }, { text: '–' }, { bar: -10, color: '#66628e' }, { text: '-10', tone: 'negative' }],
      ],
      note: '* Custo não cadastrado',
    },
    { kind: 'chart', title: 'Evolução', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="5"><rect width="4" height="4"/></svg>' },
  ],
}

describe('PdfReportWriter', () => {
  it('gera um arquivo PDF com o nome do documento', async () => {
    const file = await new PdfReportWriter().write(document)
    expect(file.name).toBe('relatorio.pdf')
    expect(file.type).toBe('application/pdf')
    expect((await file.text()).startsWith('%PDF-')).toBe(true)
  })

  it('desenha as barras na mesma escala, com as negativas à esquerda do zero', () => {
    const content = JSON.stringify(toPdfDefinition(document).content)
    expect(content).toContain('"x":55,"y":0.5,"w":165')
    expect(content).toContain('"x":0,"y":0.5,"w":55')
  })
})
