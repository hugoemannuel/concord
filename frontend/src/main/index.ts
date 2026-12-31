import {
  app,
  shell,
  BrowserWindow,
  Menu,
  session
} from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import trayIcon from '../../resources/tray.png?asset'
import trayIcon2x from '../../resources/tray-2x.png?asset'
import './screen/captureSwitches'
import { registerScreenShareHandlers, type ScreenPicker } from './screen/screenShareHandlers'
import { screenFlowArgs, screenShareFlow } from '../shared/screenShareFlow'
import { enforceSandbox, SANDBOXED_PREFERENCES } from './security/sandbox'
import { appOrigins, setupSessionPermissions } from './security/sessionPermissions'
import { setupYouTubeReferer } from './security/youtubeReferer'
import {
  attachCloseToTray,
  ensureSingleInstance,
  isInCall,
  onCallStateChange,
  refreshAppIcon,
  setupBackground,
  startHidden
} from './window/background'
import { appIconFiles, keepWindowIcon, loadAppIcon, registerAppIcon, windowIconOptions } from './appIcon/appIcon'
import { watchWindowActivity } from './window/windowActivity'
import { registerContentProtection } from './window/contentProtection'
import { setupUpdater } from './updates/updater'
import { mandatoryUpdateFor } from './updates/startupRequired'
import { updateFeedFor } from './server/serverChoice'
import { registerServerDiagnostics, startServerChoice } from './server/serverSetup'
import { serverArgs } from '../shared/serverConnection'
import { setupOverlay } from './overlay/overlay'
import { setupGlobalKeybinds } from './keybinds/globalKeybinds'
import { setupPushToTalk } from './keybinds/pushToTalkHook'
import { setupGames } from './activity/games'
import { setupMusic } from './activity/music'
import { setupAppMetrics } from './app/appMetrics'
import { setupDeviceStats } from './deviceStats/setupDeviceStats'
import { setupTTS } from './tts/ttsSetup'
import { setupPerfLog } from './perf/setupPerfLog'
import { handleInviteArgs, handleInviteUrl, setupInviteProtocol } from './app/inviteProtocol'
import { closeActivity, setupActivities } from './activity/activityWindow'
import { APP_USER_MODEL_ID } from './window/toastPolicy'
import { setupToasts } from './window/toasts'
import { TITLE_BAR_COLOR, titleBarOptions } from './window/windowPolicy'
import { registerThemeHandlers } from './window/titleBarTheme'
import { isSafeExternalUrl } from '../shared/externalUrl'
import { guardNavigation } from './window/navigationGuard'
import { loadRenderer } from './window/loadRenderer'
import { attachContextMenu } from './window/contextMenuHost'
import { setupSpellChecker } from './window/spellChecker'
import { registerScreenAudio } from './screen/screenAudio'
import { setupNativeLive } from './nativeLive/setupNativeLive'
import { openSplash } from './splash/openSplash'
import { createMainWindowStartup } from './splash/mainWindowStartup'
import { takeHiddenRelaunch } from './splash/splashMarks'
import { setupErrorReport } from './errorReport/setupErrorReport'
import { registerAttachmentDownload } from './downloads/attachmentDownload'

let mainWindow: BrowserWindow | null = null
/** Endereço do servidor que respondeu ao abrir (undefined no dev: o do build). */
let serverUrl: string | undefined
/** Wayland usa o seletor do sistema; o preload (em sandbox) recebe por argumento. */
const screenFlow = screenShareFlow(process.platform, process.env)
/** Aberto pelo login do sistema (ou reaberto pela instalação dele): fica na bandeja. */
let launchHidden = false
/** Servidor do Vite no dev (só lá): a única origem http liberada além dos servidores do build. */
const devRendererUrl = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
/** A janela principal carrega escondida durante a checagem de atualização e aparece depois. */
const mainStartup = createMainWindowStartup({
  create: () => createWindow(),
  // destroy: sai sem o "fechar esconde na bandeja"
  discard: () => mainWindow?.destroy(),
  // Aberto pelo "Iniciar com o Windows": fica só na bandeja.
  reveal: () => {
    if (!launchHidden) mainWindow?.show()
  }
})

/** O seletor de tela (getDisplayMedia e live nativa); null até o app estar pronto. */
let screenPicker: ScreenPicker | null = null

function createWindow(): void {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: 'Salinha',
    backgroundColor: TITLE_BAR_COLOR,
    ...titleBarOptions(process.platform),
    ...windowIconOptions(),
    webPreferences: {
      ...SANDBOXED_PREFERENCES,
      preload: join(__dirname, '../preload/index.js'),
      // Em chamada o throttling de segundo plano fica desligado (a live travaria
      // para quem assiste); fora dela, ligado. Quem decide é o watchWindowActivity.
      backgroundThrottling: false,
      additionalArguments: [...serverArgs(serverUrl), ...screenFlowArgs(screenFlow)]
    }
  })

  mainStartup.dispatch('created')
  mainWindow.on('ready-to-show', () => mainStartup.dispatch('ready'))
  attachCloseToTray(mainWindow)
  keepWindowIcon(mainWindow)
  watchWindowActivity(mainWindow, { inCall: isInCall, onCallStateChange })

  mainWindow.on('closed', () => {
    screenPicker?.dismiss()
    closeActivity()
    mainWindow = null
    mainStartup.dispatch('closed')
  })

  // Link do chat (target="_blank") abre no navegador de fora. Só http/https:
  // o openExternal abriria qualquer esquema (file:, smb:, ms-settings:…).
  // Link de convite nosso abre a confirmação aqui mesmo, não o navegador.
  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (handleInviteUrl(details.url, () => mainWindow)) return { action: 'deny' }
    if (isSafeExternalUrl(details.url)) void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Link clicado dentro do app: convite nosso abre aqui; o resto, lá fora.
  const openOutside = (url: string): void => {
    if (handleInviteUrl(url, () => mainWindow)) return
    if (isSafeExternalUrl(url)) void shell.openExternal(url)
  }
  guardNavigation(mainWindow.webContents, openOutside)
  // Botão direito (com as sugestões do corretor).
  attachContextMenu(mainWindow, openOutside)

  loadRenderer(mainWindow)
}

setupErrorReport(() => mainWindow) // relatório de erros (docs/adr/0068): antes de tudo

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
// Só uma instância: abrir de novo traz a janela existente.
// app.exit (não quit): sai na hora, sem criar janela/bandeja duplicadas.
// O app se chamava Concord: a pasta de dados continua a mesma para ninguém
// perder o login nem as configurações (antes do lock, que mora nela).
app.setPath('userData', join(app.getPath('appData'), 'Concord'))
enforceSandbox(app)
if (
  !ensureSingleInstance(
    () => mainWindow,
    (argv) => handleInviteArgs(argv, () => mainWindow)
  )
) {
  app.exit(0)
} else {
  // Link salinha://convite/<código>: registra o protocolo e guarda o convite
  // que abriu o app (o renderer busca quando carregar).
  setupInviteProtocol(() => mainWindow)
}

app.whenReady().then(() => {
  // Primeiro de tudo: o tempo de abertura medido começa daqui. Sem --perf-log não faz nada.
  setupPerfLog(() => mainWindow)
  // A janelinha de abertura aparece já: atualiza (se houver) antes de abrir.
  launchHidden = startHidden() || takeHiddenRelaunch()
  loadAppIcon({ window: icon, small: trayIcon, large: trayIcon2x })
  const splash = openSplash(launchHidden, appIconFiles().window, (view) => mainStartup.splashPhase(view.phase))
  // Testa os endereços do servidor enquanto o resto inicia.
  const serverChoice = startServerChoice(__CONCORD_SERVER_URLS__)
  registerServerDiagnostics(serverChoice, __CONCORD_SERVER_URLS__)
  // Set app user model id for windows. Mantém o id do Concord (nome antigo):
  // é o que liga notificações, atalho de login e instalação ao mesmo app.
  electronApp.setAppUserModelId(APP_USER_MODEL_ID)
  // Antes de qualquer notificação: CLSID fixo e atalho do Menu Iniciar.
  setupToasts()
  // Câmera, microfone, notificação...: só o próprio app e só o que ele usa.
  const origins = appOrigins(join(__dirname, '../renderer'), devRendererUrl, __CONCORD_SERVER_URLS__)
  setupSessionPermissions(app, session.defaultSession, origins)
  // Vídeo do YouTube no chat: o player precisa saber de que site veio.
  setupYouTubeReferer(session.defaultSession, __CONCORD_SERVER_URLS__)
  // Corretor em português do Brasil e inglês (issue #795).
  setupSpellChecker(session.defaultSession, process.platform)
  // Sem a barra "File Edit View Window" padrão do Electron (aparecia no Alt).
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)

  screenPicker = registerScreenShareHandlers(() => mainWindow, screenFlow)
  registerThemeHandlers(() => mainWindow)
  registerScreenAudio()
  setupNativeLive({
    getWindow: () => mainWindow,
    picker: screenPicker,
    servers: __CONCORD_SERVER_URLS__
  })
  setupBackground(() => mainWindow, appIconFiles)
  registerAppIcon(() => mainWindow, refreshAppIcon)
  registerContentProtection(() => mainWindow)
  registerAttachmentDownload(() => mainWindow, is.dev ? [...__CONCORD_SERVER_URLS__, 'http://localhost:8080'] : __CONCORD_SERVER_URLS__)
  setupOverlay(() => mainWindow)
  setupGlobalKeybinds(() => mainWindow)
  setupPushToTalk(() => mainWindow, screenFlow !== 'portal')
  setupActivities(() => mainWindow)
  setupGames(() => mainWindow)
  setupMusic(() => mainWindow)
  setupAppMetrics(() => mainWindow)
  setupDeviceStats(() => mainWindow)
  setupTTS(() => mainWindow)

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // A janela abre já com o endereço que responde (o principal ou um
  // alternativo, se o principal estiver bloqueado na rede de quem usa).
  void serverChoice.then(async (choice) => {
    serverUrl = choice?.url
    const startupUpdate = setupUpdater(() => mainWindow, {
      feedUrl: updateFeedFor(__CONCORD_UPDATE_URL__, serverUrl),
      publicKeyPem: __CONCORD_UPDATE_PUBKEY__
    })
    // A janela carrega escondida enquanto a janelinha checa a atualização.
    createWindow()
    // Versão abaixo da mínima (ADR 0066): sem "Abrir sem atualizar".
    await splash.update(startupUpdate, mandatoryUpdateFor(serverUrl))
    mainStartup.dispatch('released')
    splash.handOff(mainStartup.handOffTarget())
  })

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
