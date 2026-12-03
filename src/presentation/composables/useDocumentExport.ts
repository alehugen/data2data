import { ref } from 'vue'
import type { ReportDocument } from '@/application'
import { container } from '@/infrastructure/container'
import { saveFile } from '@/presentation/saveFile'

export function useDocumentExport<Key extends string>() {
  const exporting = ref<Key | null>(null)
  const exportError = ref<string | null>(null)

  async function exportDocument(key: Key, build: () => ReportDocument) {
    if (exporting.value !== null) return
    exporting.value = key
    exportError.value = null
    try {
      saveFile(await container.documentWriter.write(build()))
    } catch (error) {
      console.error(error)
      exportError.value = 'Não foi possível gerar o PDF. Tente novamente.'
    } finally {
      exporting.value = null
    }
  }

  return { exporting, exportError, exportDocument }
}
