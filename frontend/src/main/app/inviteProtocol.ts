import { app, BrowserWindow, ipcMain } from 'electron'
import { INVITE_PROTOCOL } from '../../renderer/src/features/servers/lib/inviteLink'
import { PendingInvite } from './inviteDeepLink'
import { protocolRegistration } from './protocolRegistration'
import { isWindowsStore } from './windowsStore'

// Links salinha://convite/<código>: o site abre o app no convite. Só o
// convite passa (inviteLink.parseInviteDeepLink); qualquer outro salinha://
// é ignorado.

const pending = new PendingInvite()

/** Registra o salinha:// no sistema (ver protocolRegistration.ts). */
function registerProtocol(): void {
  const args = protocolRegistration({
    platform: process.platform,
    packaged: app.isPackaged,
    portable: !!process.env.PORTABLE_EXECUTABLE_FILE,
    windowsStore: isWindowsStore(),
    argv: process.argv,
    execPath: process.execPath
  })
  if (!args) return
  if (args.length === 0) app.setAsDefaultProtocolClient(INVITE_PROTOCOL)
  else app.setAsDefaultProtocolClient(INVITE_PROTOCOL, args[0], args[1])
}

function notify(getWindow: () => BrowserWindow | null): void {
  const win = getWindow()
  if (win && !win.isDestroyed()) win.webContents.send('invite:open')
}

/** Args de uma segunda instância (o app já estava aberto e o link chegou). */
export function handleInviteArgs(
  argv: readonly string[],
  getWindow: () => BrowserWindow | null
): void {
  if (pending.offerArgs(argv)) notify(getWindow)
}

/**
 * Link https de convite nosso clicado dentro do app (janela nova, "Abrir no
 * navegador" do menu): abre a confirmação no app em vez do navegador. true se
 * era um convite nosso (quem chamou não deve abrir o navegador).
 */
export function handleInviteUrl(url: string, getWindow: () => BrowserWindow | null): boolean {
  // O servidor do build (PUBLIC_URL) é a origem de __CONCORD_UPDATE_URL__; em dev é vazio.
  let server: string | undefined
  try {
    server = __CONCORD_UPDATE_URL__ ? new URL(__CONCORD_UPDATE_URL__).origin : undefined
  } catch {
    server = undefined
  }
  if (!pending.offerWebUrl(url, [server])) return false
  notify(getWindow)
  return true
}

/** Chamar antes do whenReady: guarda o convite da partida a frio. */
export function setupInviteProtocol(getWindow: () => BrowserWindow | null): void {
  registerProtocol()
  pending.offerArgs(process.argv)

  // macOS entrega o link por evento, não por args.
  app.on('open-url', (event, url) => {
    event.preventDefault()
    if (pending.offerUrl(url)) notify(getWindow)
  })

  ipcMain.handle('invite:take-pending', () => pending.take())
}
