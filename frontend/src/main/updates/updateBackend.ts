// Escolhe o motor de atualização: no Linux fora do AppImage montado usa o
// LinuxUpdater (.tar.gz assinado em ~/.local/share/salinha); nos demais casos
// (Windows e AppImage montado) usa o electron-updater.
import { app, net } from 'electron'
import { autoUpdater } from 'electron-updater'
import { realpathSync } from 'fs'
import { homedir } from 'os'
import { updateBackendKind } from './linuxInstall'
import { LinuxUpdater } from './linuxUpdater'

/** Linux: depois disso aberto, a versão nova "pegou" e o lançador não volta. */
const BOOT_CONFIRM_MS = 10_000

export interface DownloadedUpdate {
  version: string
  downloadedFile: string
}

/** O que o updater usa do autoUpdater (e o LinuxUpdater também oferece). */
export interface UpdateBackend {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on(event: string, listener: (...args: any[]) => void): unknown
  checkForUpdates(): Promise<unknown>
  downloadUpdate(): Promise<unknown>
  quitAndInstall(isSilent: boolean, isForceRunAfter: boolean): void
  /** Linux: extrai e confere o pacote (os bytes já com a assinatura válida). */
  stage?(event: DownloadedUpdate, data: Buffer): Promise<void>
  /** Linux: false = só com clique (migração, versão que já voltou atrás). */
  canAutoInstall?(version: string): boolean
}

export function createUpdateBackend(feedUrl: string): {
  backend: UpdateBackend
  linuxSelfUpdating: boolean
} {
  let realExecPath = process.execPath
  try {
    realExecPath = realpathSync(process.execPath)
  } catch {
    // fica o caminho como veio
  }
  if (updateBackendKind(process.platform, process.env, realExecPath) === 'linux-managed') {
    const linux = new LinuxUpdater({
      feedUrl,
      currentVersion: app.getVersion(),
      execPath: process.execPath,
      home: homedir(),
      env: process.env,
      argv: process.argv.slice(1),
      fetch: (url) => net.fetch(url),
      relaunch: (options) => app.relaunch(options),
      quit: () => app.quit()
    })
    setTimeout(() => linux.confirmStartup(), BOOT_CONFIRM_MS)
    return { backend: linux, linuxSelfUpdating: true }
  }
  autoUpdater.setFeedURL({ provider: 'generic', url: feedUrl })
  autoUpdater.autoDownload = false
  // A instalação passa pela verificação da assinatura — nunca automática.
  autoUpdater.autoInstallOnAppQuit = false
  return { backend: autoUpdater, linuxSelfUpdating: false }
}
