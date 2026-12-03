export type DocumentTone = 'positive' | 'negative' | 'muted'

export interface DocumentText {
  readonly text: string
  readonly tone?: DocumentTone
  readonly swatch?: string
}

export interface DocumentBar {
  readonly bar: number
  readonly color: string
}

export type DocumentCell = DocumentText | DocumentBar

export interface DocumentColumn {
  readonly label: string
  readonly kind: 'text' | 'label' | 'number' | 'bar'
}

export interface DocumentShare {
  readonly title: string
  readonly total: string
  readonly proportional: boolean
  readonly segments: readonly { readonly label: string; readonly value: number; readonly text: string; readonly color: string }[]
}

interface BlockHeading {
  readonly title: string
  readonly subtitle?: string
}

export interface TableBlock extends BlockHeading {
  readonly kind: 'table'
  readonly columns: readonly DocumentColumn[]
  readonly rows: readonly (readonly DocumentCell[])[]
  readonly note?: string
}

export interface SharesBlock extends BlockHeading {
  readonly kind: 'shares'
  readonly shares: readonly DocumentShare[]
}

export interface ChartBlock extends BlockHeading {
  readonly kind: 'chart'
  readonly svg: string
}

export type DocumentBlock = TableBlock | SharesBlock | ChartBlock

export interface ReportDocument {
  readonly fileName: string
  readonly title: string
  readonly subtitle?: string
  readonly blocks: readonly DocumentBlock[]
}

export interface ReportDocumentWriter {
  write(document: ReportDocument): Promise<File>
}
