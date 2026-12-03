import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces'
import type { DocumentBlock, DocumentCell, DocumentColumn, DocumentShare, DocumentTone, ReportDocument, ReportDocumentWriter, TableBlock } from '@/application'

const MARGIN = 40
const PAGE_WIDTH = 841.89
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BAR_WIDTH = 220
const DOT = 6

const INK = '#1c1a36'
const MUTED = '#66628e'
const RULE = '#dedbef'
const HEAD_FILL = '#f3f2fa'
const TONES: Record<DocumentTone, string> = { positive: '#157a50', negative: '#c4314b', muted: MUTED }

export class PdfReportWriter implements ReportDocumentWriter {
  async write(document: ReportDocument): Promise<File> {
    const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
      import('pdfmake/build/pdfmake'),
      import('pdfmake/build/vfs_fonts'),
    ])
    pdfMake.addVirtualFileSystem(fonts)
    const blob = await pdfMake.createPdf(toPdfDefinition(document)).getBlob()
    return new File([blob], document.fileName, { type: 'application/pdf' })
  }
}

export function toPdfDefinition({ title, subtitle, blocks }: ReportDocument): TDocumentDefinitions {
  return {
    info: { title, creator: 'data2data' },
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: MARGIN,
    defaultStyle: { fontSize: 8, color: INK },
    footer: (page, total) => ({
      columns: [`data2data | ${title}`, { text: `Página ${page} de ${total}`, alignment: 'right' }],
      color: MUTED,
      margin: [MARGIN, 14, MARGIN, 0],
    }),
    // Evita deixar o título de uma tabela sozinho no fim da página.
    pageBreakBefore: (node) => node.headlineLevel === 1 && node.startPosition.verticalRatio > 0.75,
    content: [
      { text: title, fontSize: 20, bold: true },
      ...(subtitle ? [{ text: subtitle, fontSize: 10, color: MUTED }] : []),
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineColor: RULE, lineWidth: 1 }], margin: [0, 8, 0, 16] },
      ...blocks.flatMap(blockContent),
    ],
  }
}

function blockContent(block: DocumentBlock): Content[] {
  const heading = [
    { text: block.title, fontSize: 14, bold: true, ...(block.kind === 'table' && { headlineLevel: 1 }) },
    ...(block.subtitle ? [{ text: block.subtitle, fontSize: 9, color: MUTED }] : []),
  ]
  if (block.kind === 'table') {
    return [...heading, table(block), { text: block.note ?? '', color: MUTED, margin: [0, 4, 0, 20] }]
  }
  const body: Content[] = block.kind === 'shares' ? block.shares.map(share) : [{ svg: block.svg, width: CONTENT_WIDTH, margin: [0, 8, 0, 0] }]
  return [{ stack: [...heading, ...body], unbreakable: true, margin: [0, 0, 0, 28] }]
}

const WIDTHS: Record<DocumentColumn['kind'], string | number> = { text: '*', label: 'auto', number: 'auto', bar: BAR_WIDTH }

function table({ columns, rows }: TableBlock): Content {
  const scales = columns.map((_, index) => {
    const values = rows.map((row) => row[index]).map((cell) => (cell && 'bar' in cell ? cell.bar : 0))
    return values.reduce((scale, value) => ({ min: Math.min(scale.min, value), max: Math.max(scale.max, value) }), { min: 0, max: 0 })
  })
  const alignment = (index: number) => (columns[index]?.kind === 'number' ? 'right' : 'left')

  return {
    margin: [0, 8, 0, 0],
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      widths: columns.map((column) => WIDTHS[column.kind]),
      body: [
        columns.map((column, index): TableCell => ({
          text: column.label,
          bold: true,
          color: MUTED,
          fillColor: HEAD_FILL,
          alignment: alignment(index),
        })),
        ...rows.map((row) => row.map((cell, index): TableCell => tableCell(cell, alignment(index), scales[index]!))),
      ],
    },
    layout: {
      hLineWidth: (line) => (line === 0 ? 0 : 0.5),
      vLineWidth: () => 0,
      hLineColor: () => RULE,
      paddingTop: () => 4,
      paddingBottom: () => 4,
      paddingLeft: () => 5,
      paddingRight: () => 5,
    },
  }
}

function tableCell(cell: DocumentCell, alignment: 'left' | 'right', { min, max }: { min: number; max: number }): TableCell {
  if ('bar' in cell) {
    const unit = max > min ? BAR_WIDTH / (max - min) : 0
    const length = Math.abs(cell.bar) * unit
    const x = (Math.min(cell.bar, 0) - min) * unit
    return { canvas: [{ type: 'rect', x, y: 0.5, w: length, h: 9, color: cell.color, lineWidth: 0 }] }
  }
  const color = cell.tone ? TONES[cell.tone] : INK
  if (cell.swatch) return { columns: [dot(cell.swatch), { text: cell.text, width: 'auto', color }], columnGap: 4 }
  return { text: cell.text, color, alignment, noWrap: alignment === 'right' }
}

function share({ title, total, proportional, segments }: DocumentShare): Content {
  const visible = segments.filter((segment) => segment.value > 0)
  const sum = visible.reduce((acc, segment) => acc + segment.value, 0)
  let x = 0
  const bars = visible.map((segment) => {
    const w = (segment.value / sum) * CONTENT_WIDTH
    const bar = { type: 'rect' as const, x, y: 0, w: Math.max(w - 1, 0.5), h: 11, color: segment.color, lineWidth: 0 }
    x += w
    return bar
  })
  return {
    margin: [0, 12, 0, 0],
    stack: [
      { columns: [{ text: title, bold: true }, { text: total, color: MUTED, alignment: 'right' }], fontSize: 10 },
      ...(proportional ? [{ canvas: bars, margin: [0, 4, 0, 0] as [number, number, number, number] }] : []),
      {
        margin: [0, 5, 0, 0],
        columnGap: 4,
        columns: segments.flatMap((segment) => [
          dot(segment.color),
          { text: `${segment.label}: ${segment.text}`, width: 'auto', color: segment.value < 0 ? TONES.negative : INK, margin: [0, 0, 12, 0] },
        ]),
      },
    ],
  }
}

const dot = (color: string) => ({
  width: DOT,
  canvas: [{ type: 'ellipse' as const, x: DOT / 2, y: DOT / 2 + 1.5, r1: DOT / 2, r2: DOT / 2, color, lineWidth: 0 }],
})
