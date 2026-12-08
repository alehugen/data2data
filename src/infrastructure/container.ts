import {
  AnalyzeAbcUseCase,
  AnalyzeDatasetUseCase,
  AnalyzeDreUseCase,
  ImportFileUseCase,
  ListReportsUseCase,
  RemoveReportUseCase,
  type ReportDocumentWriter,
} from '@/application'
import { CsvFileParser } from './CsvFileParser'
import { InMemoryReportRepository } from './InMemoryReportRepository'
import { PdfReportWriter } from './PdfReportWriter'
import { STONE_CARD_RATES } from './stoneCardRates'
import {
  buildAbcTemplate,
  buildDreTemplate,
  buildProfitTemplate,
  buildSampleFiles,
  periodSuffix,
  previousMonth,
  sampleStatement,
} from './templates'
import { XlsxFileParser } from './XlsxFileParser'

const reportRepository = new InMemoryReportRepository()
const parsers = [new CsvFileParser(), new XlsxFileParser()]

export const container = {
  importFile: new ImportFileUseCase(parsers, reportRepository),
  listReports: new ListReportsUseCase(reportRepository),
  removeReport: new RemoveReportUseCase(reportRepository),
  analyzeDataset: new AnalyzeDatasetUseCase(),
  analyzeDre: new AnalyzeDreUseCase(),
  analyzeAbc: new AnalyzeAbcUseCase(),
  documentWriter: new PdfReportWriter() as ReportDocumentWriter,
  cardRateTables: STONE_CARD_RATES,
  templates: {
    dre: buildDreTemplate,
    abc: buildAbcTemplate,
    profit: buildProfitTemplate,
    samples: buildSampleFiles,
    statement: sampleStatement,
    lastMonth: () => previousMonth(new Date()),
    fileSuffix: periodSuffix,
  },
}
