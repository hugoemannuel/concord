import { ipcMain, shell, type BrowserWindow } from 'electron'
import {
  findAuthorizeDeepLink,
  parseAuthorizeDeepLink
} from '../../renderer/src/features/oauth/lib/authorizeRequest'
import { programReturnUrl } from '../../shared/programReturnUrl'
import { fromWindow } from '../window/ipcGuard'

// Links salinha://autorizar?…: um programa pediu acesso à conta e a pessoa quis
// responder no aplicativo. Guarda o pedido até o renderer buscar (partida a
// frio) e abre, fora do app, a volta para o programa.

type GetWindow = () => BrowserWindow | null

let pending: string | null = null

function keep(path: string | null, getWindow: GetWindow): void {
  if (!path) return
  pending = path
  const win = getWindow()
  if (win && !win.isDestroyed()) win.webContents.send('authorize:open')
}

/** Args do processo (partida a frio ou segunda instância). */
export function offerAuthorizeArgs(argv: readonly string[], getWindow: GetWindow): void {
  keep(findAuthorizeDeepLink(argv), getWindow)
}

/** URL do open-url (macOS). */
export function offerAuthorizeUrl(url: string, getWindow: GetWindow): void {
  keep(parseAuthorizeDeepLink(url), getWindow)
}

/** Só endereço de programa (programReturnUrl). true se o sistema abriu. */
async function openProgram(raw: unknown): Promise<boolean> {
  const url = programReturnUrl(raw)
  if (!url) return false
  try {
    await shell.openExternal(url)
    return true
  } catch {
    return false
  }
}

export function setupAuthorizeLink(getWindow: GetWindow): void {
  ipcMain.handle('authorize:take-pending', (event): string | null => {
    if (!fromWindow(event, getWindow)) return null
    const path = pending
    pending = null
    return path
  })
  ipcMain.handle('authorize:return', (event, url: unknown): Promise<boolean> | boolean =>
    fromWindow(event, getWindow) ? openProgram(url) : false
  )
}
