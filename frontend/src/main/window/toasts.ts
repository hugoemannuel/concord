import { app, shell } from 'electron'
import { existsSync, unlinkSync } from 'fs'
import { dirname, join } from 'path'
import { appendLog } from '../app/appLog'
import { isWindowsStore } from '../app/windowsStore'
import {
  APP_USER_MODEL_ID,
  isOurLegacyShortcut,
  LEGACY_START_MENU_SHORTCUT,
  shortcutFix,
  START_MENU_SHORTCUT,
  TOAST_ACTIVATOR_CLSID,
  toastSetupNeeded,
  type ShortcutInfo
} from './toastPolicy'

// Toasts do Windows: CLSID fixo + atalho do Menu Iniciar com AUMID e CLSID.
// O instalador (electron-builder) grava só o AUMID no atalho; completamos aqui.

/** Log de notificações: %APPDATA%\\Concord\\logs\\notifications.log no Windows. */
export function logNotification(message: string): void {
  appendLog('notifications.log', message)
}

/** null = não existe; undefined = existe mas não deu para ler (não mexe). */
function readShortcut(path: string): ShortcutInfo | null | undefined {
  if (!existsSync(path)) return null
  try {
    return shell.readShortcutLink(path)
  } catch (err) {
    logNotification(`não deu para ler ${path}: ${String(err)}`)
    return undefined
  }
}

function ensureShortcut(path: string): void {
  const current = readShortcut(path)
  if (current === undefined) return
  const wanted: ShortcutInfo = {
    target: process.execPath,
    appUserModelId: APP_USER_MODEL_ID,
    toastActivatorClsid: TOAST_ACTIVATOR_CLSID
  }
  const fix = shortcutFix(current, wanted)
  if (!fix) return
  const ok = shell.writeShortcutLink(path, fix, {
    ...wanted,
    cwd: dirname(process.execPath),
    // O ícone pode apontar para o Concord.exe que não existe mais.
    icon: process.execPath,
    iconIndex: 0
  })
  logNotification(`atalho ${path}: ${fix} ${ok ? 'ok' : 'falhou'}`)
}

/**
 * Concord.lnk que sobrou de antes da renomeação: um segundo atalho com o nosso
 * AUMID pode ser o escolhido pelo Windows (sem o CLSID, sem aviso) e deixa uma
 * entrada "Concord" no Menu Iniciar. Se for nosso, apaga.
 */
function removeLegacyShortcut(path: string): void {
  const current = readShortcut(path)
  if (!current || !isOurLegacyShortcut(current, process.execPath)) return
  try {
    unlinkSync(path)
    logNotification(`atalho antigo ${path}: apagado`)
  } catch (err) {
    logNotification(`não deu para apagar ${path}: ${String(err)}`)
  }
}

/**
 * AUMID fixo (o do Concord, nome antigo): liga notificações, atalho de login e
 * instalação ao mesmo app. No pacote da Microsoft Store o Windows já usa o do
 * pacote; trocar separaria a janela do ícone fixado e das notificações.
 */
export function setupAppUserModelId(): void {
  if (isWindowsStore()) return
  // Em dev o atalho é do electron.exe (o mesmo que o @electron-toolkit fazia).
  app.setAppUserModelId(app.isPackaged ? APP_USER_MODEL_ID : process.execPath)
}

/** Chamar cedo, antes de qualquer notificação (o CLSID entra no registro). */
export function setupToasts(): void {
  const needed = toastSetupNeeded({
    platform: process.platform,
    packaged: app.isPackaged,
    portable: !!process.env.PORTABLE_EXECUTABLE_FILE,
    windowsStore: isWindowsStore()
  })
  if (!needed) return
  try {
    app.setToastActivatorCLSID(TOAST_ACTIVATOR_CLSID)
  } catch (err) {
    logNotification(`setToastActivatorCLSID falhou: ${String(err)}`)
  }
  const programs = join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  try {
    ensureShortcut(join(programs, START_MENU_SHORTCUT))
    removeLegacyShortcut(join(programs, LEGACY_START_MENU_SHORTCUT))
  } catch (err) {
    logNotification(`falha ao preparar o atalho do Menu Iniciar: ${String(err)}`)
  }
}
