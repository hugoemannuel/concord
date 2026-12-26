import {
  app,
  desktopCapturer,
  ipcMain,
  screen,
  type BrowserWindow,
  type WebContents
} from 'electron'
import { spawn } from 'child_process'
import { existsSync } from 'fs'
import { release } from 'os'
import { join } from 'path'
import type { NativeLiveAvailability, NativeLiveBounds } from '../../shared/nativeLive'
import { appendLog, logPath } from '../app/appLog'
import { detectLinuxGpu } from '../screen/linuxGpu'
import { restoreWindow } from '../screen/minimizedWindows'
import type { ScreenPicker } from '../screen/screenShareHandlers'
import { findSource } from '../screen/shareSource'
import { fromWindow } from '../window/ipcGuard'
import { logHelperStderr, withoutTokens } from './helperLog'
import { nativeLiveAvailability, probeEncoders } from './liveCapabilities'
import { isOwnLiveServer } from './liveServer'
import { toNativeSource, type HeldSource } from './liveSource'
import { NativeLiveHost } from './nativeLiveHost'

// Live pelo motor nativo (docs/adr/0031 e 0135): o renderer pede, o main abre o
// helper concord-live e devolve os eventos. Uma live por vez, presa à página
// que pediu: recarregar ou fechar a página para a live (sem live fantasma).

const LOG = 'native-live.log'
const log = (message: string): void => appendLog(LOG, withoutTokens(message))
const WINDOWS = process.platform === 'win32'

export function liveHelperPath(): string {
  const name = WINDOWS ? 'concord-live.exe' : 'concord-live'
  return app.isPackaged
    ? join(process.resourcesPath, name)
    : join(app.getAppPath(), 'resources', WINDOWS ? 'win' : 'linux', name)
}

/** Recarregar ou trocar de página (não um #/rota nem um iframe) acaba com a live. */
export function leavesPage(details: { isMainFrame: boolean; isSameDocument: boolean }): boolean {
  return details.isMainFrame && !details.isSameDocument
}

/** O retângulo do monitor em pixels físicos (o Electron mede em DIP). */
function physicalBounds(displayId: string): NativeLiveBounds | null {
  const display = screen.getAllDisplays().find((d) => String(d.id) === displayId)
  return display ? screen.dipToScreenRect(null, display.bounds) : null
}

/** Acha a fonte escolhida (janela minimizada volta antes) e a traduz para o helper. */
async function resolveSource(sourceId: string): Promise<HeldSource | null> {
  const found = await findSource(sourceId, {
    listSources: () =>
      desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 0, height: 0 }
      }),
    restoreWindow,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  })
  const source = found && toNativeSource(found.id, physicalBounds(found.display_id))
  return source ? { id: found.id, source } : null
}

const readAvailability = (hidesBorder: boolean): Promise<NativeLiveAvailability> =>
  nativeLiveAvailability({
    platform: process.platform,
    release: release(),
    hidesBorder,
    helperExists: () => existsSync(liveHelperPath()),
    nvidiaOnly: () => detectLinuxGpu().nvidiaOnly,
    encoders: () =>
      probeEncoders(() =>
        spawn(liveHelperPath(), ['capacidades'], {
          stdio: ['ignore', 'pipe', 'ignore'],
          windowsHide: true
        })
      )
  })

/** A página recarregou, fechou ou o processo dela morreu: ninguém mais controla a live. */
export function onPageGone(contents: WebContents, gone: () => void): void {
  contents.once('destroyed', gone)
  contents.on('render-process-gone', gone)
  contents.on('did-start-navigation', (details) => {
    if (leavesPage(details)) gone()
  })
}

export interface NativeLiveSetup {
  getWindow: () => BrowserWindow | null
  picker: ScreenPicker
  /** Endereços do servidor no build: a live só vai para um deles. */
  servers: readonly string[]
  /** "Ocultar borda amarela ao transmitir" está valendo. */
  hidesBorder: boolean
}

export function setupNativeLive(setup: NativeLiveSetup): void {
  const { getWindow, picker, servers, hidesBorder } = setup
  let owner: WebContents | null = null
  const host = new NativeLiveHost({
    spawnLive: (path) => {
      const child = spawn(path, [], { env: process.env, windowsHide: true })
      logHelperStderr(child.stderr, log)
      return child
    },
    helperPath: liveHelperPath,
    picksInApp: WINDOWS,
    picker,
    resolveSource,
    isOwnServer: (url) => isOwnLiveServer(url, servers),
    appPid: process.pid,
    logPath: () => logPath(LOG),
    send: (event) => {
      if (owner && !owner.isDestroyed()) owner.send('native-live:event', event)
    },
    log
  })
  const stop = (): void => host.stop()

  /** A live é da página que a pediu. */
  const bindOwner = (contents: WebContents): void => {
    if (owner === contents) return
    owner = contents
    onPageGone(contents, () => {
      if (owner === contents) stop()
    })
  }

  // Só a janela principal: o overlay e as atividades não mexem na live.
  const allowed = (event: { sender: unknown }): boolean => fromWindow(event, getWindow)
  // A resposta não muda com o app aberto, e perguntar abre o codificador da placa.
  let availability: Promise<NativeLiveAvailability> | null = null

  ipcMain.handle('native-live:availability', () => (availability ??= readAvailability(hidesBorder)))
  ipcMain.handle('native-live:pick', (event) =>
    allowed(event) ? host.pick() : { status: 'cancelled' }
  )
  ipcMain.handle('native-live:start', (event, payload: unknown) => {
    if (!allowed(event)) return false
    bindOwner(event.sender)
    return host.start(payload)
  })
  ipcMain.handle('native-live:hand-over', async (event) => {
    const sourceId = allowed(event) ? host.handOver() : null
    // O getDisplayMedia exige um clique recente, e o da pessoa pode já ter passado.
    if (sourceId) await event.sender.executeJavaScript('0', true)
    return sourceId
  })
  ipcMain.on('native-live:quality', (event, payload: unknown) => {
    if (allowed(event)) host.setQuality(payload)
  })
  ipcMain.on('native-live:preview', (event, payload: unknown) => {
    if (allowed(event)) host.setPreview(payload)
  })
  ipcMain.on('native-live:stop', (event) => {
    if (allowed(event)) stop()
  })
  app.on('before-quit', stop)
}
