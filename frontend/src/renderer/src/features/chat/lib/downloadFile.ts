import type { DownloadOutcome } from '../../../../../shared/attachmentDownload'
import { showToast } from '../../../shared/store/toastStore'
import { freshMediaUrl } from '../api/mediaFile'
import type { Attachment } from '../api/messages'

/** Quanto o blob: fica vivo depois do clique (o download já começou). */
const REVOKE_AFTER_MS = 60_000

/** Clica num <a download> temporário. */
function clickDownload(url: string, filename: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/** Salva o blob (uma imagem montada no app) com o nome dado. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  clickDownload(url, filename)
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS)
}

interface DownloadDeps {
  mediaUrl: (attachmentId: string) => Promise<string>
  /** App desktop: o main baixa (window.api.attachments). No navegador não existe. */
  native?: (url: string) => Promise<DownloadOutcome>
  /** Navegador: o servidor manda o arquivo como anexo, e ele vai para Downloads. */
  link: (url: string, filename: string) => void
}

const defaultDeps = (): DownloadDeps => ({
  mediaUrl: freshMediaUrl,
  native: window.api?.attachments?.download,
  link: clickDownload
})

/**
 * Salva o arquivo do anexo com o nome original, direto no disco: com até
 * 100 MB ele não pode passar pela memória do app. Falhou, avisa.
 */
export async function downloadAttachment(
  attachment: Pick<Attachment, 'id' | 'filename'>,
  deps: DownloadDeps = defaultDeps()
): Promise<void> {
  try {
    const url = await deps.mediaUrl(attachment.id)
    if (!deps.native) return deps.link(url, attachment.filename)
    if ((await deps.native(url)) === 'interrupted') throw new Error('download interrompido')
  } catch {
    showToast.error('Não deu para salvar o arquivo.')
  }
}
