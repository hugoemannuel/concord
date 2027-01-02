import { ipcRenderer } from 'electron'
import type { DownloadOutcome } from '../shared/attachmentDownload'

// window.api.attachments: o anexo do chat vai direto para o disco
// (main/downloads/attachmentDownload).
export const attachmentsApi = {
  /** Pergunta onde salvar e baixa; responde quando terminar. */
  download(url: string): Promise<DownloadOutcome> {
    return ipcRenderer.invoke('attachment:download', url)
  }
}
