import { describe, expect, it } from 'vitest'
import { ABC_ALL_MONTHS, AnalyzeAbcUseCase, type TableBlock } from '@/application'
import { AbcReport } from '@/domain/abc'
import { ProfitReport } from '@/domain/profit'
import { buildAbcDocument, type AbcDocumentView } from '@/presentation/abcDocument'
import { ABC_OCTOBER, ABC_SEPTEMBER, PROFIT_OCTOBER, PROFIT_SEPTEMBER, csvRows } from '@/test/fixtures'

const table = (name: string, csv: string) => ({ name, rows: csvRows(csv) })
const abc = [AbcReport.fromTable(table('set.2026', ABC_SEPTEMBER))!, AbcReport.fromTable(table('out.2026', ABC_OCTOBER))!]
const profit = [ProfitReport.fromTable(table('set.2026', PROFIT_SEPTEMBER))!, ProfitReport.fromTable(table('out.2026', PROFIT_OCTOBER))!]

function view(reports = abc, profits = profit, selection?: string): AbcDocumentView {
  const analysis = new AnalyzeAbcUseCase().execute(reports, profits, selection)!
  return { analysis, rankingBy: 'quantity', profitRows: analysis.profitability?.items ?? [], movementRows: analysis.movements }
}

const firstColumn = (block: unknown) => (block as TableBlock).rows.map((row) => ('text' in row[0]! ? row[0].text : ''))
const titles = (v: AbcDocumentView) => buildAbcDocument(v).blocks.map((block) => block.title)

describe('buildAbcDocument', () => {
  it('reúne todas as tabelas e gráficos na ordem da página', () => {
    const document = buildAbcDocument(view())
    expect(document.fileName).toBe('Curva ABC - out-26.pdf')
    expect(document.blocks.map((block) => block.title)).toEqual([
      'Distribuição por classe',
      'Ranking de itens',
      'Evolução mensal',
      'Lucro por item',
      'Lucratividade por item',
      'Movimentação',
    ])
    expect(document.blocks[2]).toMatchObject({ kind: 'chart', svg: expect.stringContaining('<svg') })
  })

  it('exporta só o bloco pedido', () => {
    const document = buildAbcDocument(view(), 'movement')
    expect(document.fileName).toBe('Curva ABC - out-26 - Movimentação.pdf')
    expect(document.blocks.map((block) => block.title)).toEqual(['Movimentação'])
  })

  it('deixa de fora o que a página não mostra', () => {
    expect(titles(view([abc[1]!], []))).toEqual(['Distribuição por classe', 'Ranking de itens'])
    expect(titles(view(abc, profit, ABC_ALL_MONTHS))).not.toContain('Movimentação')
  })

  it('segue o critério do ranking e a ordem das linhas da tela', () => {
    const base = view()
    const ranking = (rankingBy: 'quantity' | 'value') => firstColumn(buildAbcDocument({ ...base, rankingBy }, 'ranking').blocks[0])
    expect(ranking('quantity').slice(0, 2)).toEqual(['Vacina Alfa', 'Aplicação de brinco'])
    expect(ranking('value').slice(0, 2)).toEqual(['Vacina Alfa', 'Vacina Beta'])

    const reversed = [...base.profitRows].reverse()
    const rows = firstColumn(buildAbcDocument({ ...base, profitRows: reversed }, 'profitTable').blocks[0])
    expect(rows.map((name) => name.replace(' *', ''))).toEqual(reversed.map((item) => item.description))
  })

  it('marca e explica os itens sem custo cadastrado', () => {
    const block = buildAbcDocument(view(), 'profitTable').blocks[0] as TableBlock
    expect(firstColumn(block)).toContain('Produto Novo *')
    expect(block.note).toContain('Custo não cadastrado')
  })
})
