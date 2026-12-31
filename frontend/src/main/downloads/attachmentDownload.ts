import { ipcMain, type BrowserWindow, type DownloadItem } from 'electron'
import type { DownloadOutcome } from '../../shared/attachmentDownload'
import { fromWindow } from '../window/ipcGuard'

// Baixar um anexo do chat pelo Electron: ele pergunta onde salvar e grava
// direto no disco. Pelo renderer o arquivo inteiro (até 100 MB) passava pela
// memória (docs/adr/0162-anexos-de-ate-100-mb.md).

/** Sem o download começar nesse tempo, desiste (o Electron não avisa a falha). */
const START_TIMEOUT_MS = 30_000

const MEDIA_PATH = /^\/api\/media\/[0-9a-f-]{36}$/

/** De onde dá para baixar: os servidores do build e, no dev, o backend local. */
export const downloadServers = (servers: readonly string[], dev: boolean): readonly string[] =>
  dev ? [...servers, 'http://localhost:8080'] : servers

/** Só arquivo do chat, dos nossos servidores: o renderer não escolhe o que baixar. */
export function attachmentUrl(raw: unknown, servers: readonly string[]): string | null {
  if (typeof raw !== 'string' || !URL.canParse(raw)) return null
  const url = new URL(raw)
  const ours = servers.some((server) => URL.canParse(server) && new URL(server).origin === url.origin)
  return ours && MEDIA_PATH.test(url.pathname) ? url.href : null
}

/** Acompanha na barra de tarefas até acabar. */
function follow(win: BrowserWindow, item: DownloadItem): Promise<DownloadOutcome> {
  const progress = (value: number): void => {
    if (!win.isDestroyed()) win.setProgressBar(value)
  }
  return new Promise((resolve) => {
    item.on('updated', () => {
      const total = item.getTotalBytes()
      if (total > 0) progress(item.getReceivedBytes() / total)
    })
    item.once('done', (_event, state) => {
      progress(-1)
      resolve(state)
    })
  })
}

function download(win: BrowserWindow, url: string): Promise<DownloadOutcome> {
  const { session } = win.webContents
  return new Promise((resolve) => {
    const onStart = (_event: unknown, item: DownloadItem): void => {
      if (item.getURL() !== url) return
      stop()
      void follow(win, item).then(resolve)
    }
    const timer = setTimeout(() => {
      stop()
      resolve('interrupted')
    }, START_TIMEOUT_MS)
    const stop = (): void => {
      clearTimeout(timer)
      session.removeListener('will-download', onStart)
    }
    session.on('will-download', onStart)
    win.webContents.downloadURL(url)
  })
}

export function registerAttachmentDownload(
  getWindow: () => BrowserWindow | null,
  servers: readonly string[]
): void {
  ipcMain.handle('attachment:download', (event, raw: unknown): Promise<DownloadOutcome> | DownloadOutcome => {
    const win = getWindow()
    const url = attachmentUrl(raw, servers)
    if (!win || !url || !fromWindow(event, getWindow)) return 'interrupted'
    return download(win, url)
  })
}
