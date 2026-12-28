import { app, desktopCapturer, ipcMain, session, type BrowserWindow } from 'electron'
import { portalMissingMessage, type ScreenShareFlow } from '../../shared/screenShareFlow'
import { fromWindow, parseSourceId } from '../window/ipcGuard'
import { PendingDisplayRequest } from './displayPicker'
import { findGameWindow, listProcessWindows, PreferredSource } from './gameWindow'
import { restoreWindow } from './minimizedWindows'
import { NativePick } from './nativePick'
import { listPickerSources } from './pickerList'
import { audioLogPath, logAudio, startWindowAudio, stopWindowAudio } from './screenAudio'
import { checkScreenCastPortal } from './screenPortal'
import { shareStreams, type ShareDeps } from './shareSource'
import { bindWindowWatchExit, WindowWatch } from './windowWatch'

// Picker de tela (Fase 3): o getDisplayMedia do renderer dispara o handler, que
// pede ao renderer para abrir o modal de seleção e resolve com a fonte escolhida
// via IPC (estilo Discord). A live nativa usa o mesmo modal, sem getDisplayMedia.

type Window = Pick<BrowserWindow, 'webContents'>

/** Só achar a fonte pelo id: a miniatura de uma janela que recusa a captura leva mais de 1 s. */
const NO_THUMBNAIL = { width: 0, height: 0 }

/** O que a live nativa usa do seletor de tela. */
export interface ScreenPicker {
  /** A fonte escolhida no modal (ou a janela do jogo, sem abrir o modal); null = cancelou. */
  pick(): Promise<string | null>
  /** O próximo getDisplayMedia usa esta fonte, sem abrir o modal. */
  prefer(sourceId: string): void
  /** A janela transmitida foi minimizada: quem assiste vê a live congelar. */
  warnWindowHidden(): void
  /** Não deu para capturar o som da janela; `logPath` = onde está o motivo. */
  warnNoWindowSound(logPath: string): void
  /** Recusa o que espera resposta (a janela fechou). */
  dismiss(): void
}

export function registerScreenShareHandlers(
  getWindow: () => Window | null,
  flow: ScreenShareFlow
): ScreenPicker {
  const send = (channel: string, ...args: unknown[]): void =>
    getWindow()?.webContents.send(channel, ...args)
  const pendingDisplay = new PendingDisplayRequest((err) =>
    logAudio(`recusar o compartilhamento falhou: ${String(err)}`)
  )
  const nativePick = new NativePick()
  let pendingAudioRequested = false
  // Fonte escolhida de antemão (card do jogo, ou a da live nativa que falhou).
  const preferredSource = new PreferredSource()
  const captureDeps = {
    windows: () => desktopCapturer.getSources({ types: ['window'], thumbnailSize: NO_THUMBNAIL }),
    hwnds: listProcessWindows
  }
  const warnWindowHidden = (): void => send('screen-share:window-hidden')
  const windowWatch = new WindowWatch(
    async () => (await captureDeps.windows()).map((s) => s.id),
    warnWindowHidden
  )
  bindWindowWatchExit(windowWatch, app)

  ipcMain.on('screen-share:ended', () => {
    windowWatch.stop()
    preferredSource.clear()
  })

  // Wayland: o seletor é o do sistema (xdg-desktop-portal). Cada getSources
  // abre o seletor e devolve só a fonte escolhida, com id novo a cada vez —
  // por isso não dá para listar no modal do app e depois procurar pelo id.

  // O renderer pergunta antes de abrir o seletor: sem o portal, o getSources
  // falha igual a um "Cancelar" e ninguém saberia o motivo.
  ipcMain.handle('screen-share:portal-status', async () => {
    const status = flow === 'portal' ? await checkScreenCastPortal() : 'available'
    if (status === 'missing') logAudio('portal: sem a interface ScreenCast do xdg-desktop-portal')
    return { status, message: portalMissingMessage(process.env.XDG_CURRENT_DESKTOP) }
  })

  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    nativePick.settle(null)
    pendingDisplay.hold(callback)
    pendingAudioRequested = request.audioRequested
    if (flow === 'portal') {
      windowWatch.stop()
      void shareFromPortal()
      return
    }
    const preferred = preferredSource.take()
    if (preferred) void shareSource(preferred)
    else send('screen-picker:show')
  })

  // Card do jogo: acha a janela dele; se achar, a próxima live a usa.
  ipcMain.handle('screen-share:prefer-game', async (event, gameName: unknown) => {
    if (!fromWindow(event, getWindow)) return null
    preferredSource.clear()
    const id = flow === 'app' ? await findGameWindow(gameName, captureDeps) : null
    if (id) preferredSource.set(id)
    return id
  })

  // O som não vai junto no Linux (o loopback do Electron é só do Windows).
  let portalRequest = 0
  async function shareFromPortal(): Promise<void> {
    const ticket = ++portalRequest
    let source: Electron.DesktopCapturerSource | undefined
    try {
      // Tela e janela: o portal oferece as duas (vem como "window:" qualquer
      // que seja a escolha). Sem miniatura: ninguém vai ver.
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: NO_THUMBNAIL
      })
      source = sources[0]
    } catch (err) {
      // Cancelou o seletor do sistema (ou o portal falhou).
      logAudio(`portal: sem fonte (${String(err)})`)
    }
    // Um pedido mais novo chegou enquanto o seletor estava aberto: ele responde.
    if (ticket !== portalRequest) return
    const callback = pendingDisplay.take()
    if (!callback) return
    if (!source) {
      callback(null)
      return
    }
    logAudio(`compartilhando pelo portal (${source.id}): som = none`)
    callback({ video: source })
  }

  // Só lista e escolhe com um pedido pendente e pela janela principal: sem
  // isso, um XSS tiraria miniaturas da área de trabalho a qualquer hora.
  const pickerAllowed = (event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent): boolean =>
    (pendingDisplay.pending() || nativePick.pending()) && fromWindow(event, getWindow)

  ipcMain.handle('screen-picker:sources', async (event) => {
    if (!pickerAllowed(event)) return []
    return listPickerSources()
  })

  // Responde o getDisplayMedia pendente com a fonte escolhida (modal ou atalho do jogo).
  async function shareSource(sourceId: string): Promise<void> {
    const callback = pendingDisplay.take()
    if (!callback) return
    callback(await shareStreams(sourceId, shareDeps()))
  }

  const shareDeps = (): ShareDeps => ({
    listSources: () =>
      desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: NO_THUMBNAIL }),
    stopWindowAudio,
    startWindowAudio: (hwnd) => {
      const window = getWindow()
      return window ? startWindowAudio(hwnd, window.webContents) : Promise.resolve(false)
    },
    watchWindow: (id) => windowWatch.watch(id),
    stopWatch: () => windowWatch.stop(),
    warnAudioFallback: () => send('screen-audio:fallback', audioLogPath()),
    log: logAudio,
    audioRequested: pendingAudioRequested,
    platform: process.platform,
    restoreWindow,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  })

  ipcMain.on('screen-picker:select', (event, raw: unknown) => {
    const sourceId = parseSourceId(raw)
    if (!sourceId || !pickerAllowed(event)) return
    if (nativePick.pending()) nativePick.settle(sourceId)
    else void shareSource(sourceId)
  })

  ipcMain.on('screen-picker:cancel', (event) => {
    if (!fromWindow(event, getWindow)) return
    // Sem mexer no som: pode haver uma live no ar, e a pessoa só desistiu de trocar a janela.
    nativePick.settle(null)
    pendingDisplay.deny()
  })

  return {
    pick: () => {
      pendingDisplay.deny()
      const preferred = preferredSource.take()
      if (preferred) return Promise.resolve(preferred)
      if (!getWindow()) return Promise.resolve(null)
      const choice = nativePick.open()
      send('screen-picker:show')
      return choice
    },
    prefer: (sourceId) => preferredSource.set(sourceId),
    warnWindowHidden,
    warnNoWindowSound: (logPath) => send('screen-audio:fallback', logPath),
    dismiss: () => {
      nativePick.settle(null)
      pendingDisplay.deny()
    }
  }
}
