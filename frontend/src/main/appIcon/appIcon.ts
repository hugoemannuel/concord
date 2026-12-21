import { app, ipcMain, type BrowserWindow } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { DEFAULT_APP_ICON, parseAppIconId, type AppIconId } from '../../shared/appIcons'
import { fromWindow } from '../window/ipcGuard'
import type { TrayIcons } from '../window/trayImage'

// Ícone do app escolhido em Configurações → Aparência (docs/adr/0118). A
// escolha é deste computador e é lida antes da primeira janela, para o ícone
// antigo não piscar. O que não muda com o app rodando (atalho fixado, Menu
// Iniciar, instalador) a própria tela diz.

/** Os arquivos de um ícone: o da janela e os dois da bandeja. */
export interface AppIconFiles extends TrayIcons {
  window: string
}

let current: AppIconId = DEFAULT_APP_ICON
let defaults: AppIconFiles = { window: '', small: '', large: '' }

const prefPath = (): string => join(app.getPath('userData'), 'app-icon.json')

function readPref(): AppIconId {
  try {
    const saved = JSON.parse(readFileSync(prefPath(), 'utf8')) as { id?: unknown } | null
    return parseAppIconId(saved?.id) ?? DEFAULT_APP_ICON
  } catch {
    return DEFAULT_APP_ICON
  }
}

function savePref(id: AppIconId): void {
  try {
    writeFileSync(prefPath(), JSON.stringify({ id }))
  } catch {
    // sem onde gravar: vale até fechar o app
  }
}

/** Lê a escolha. Chamar antes de criar qualquer janela (depois do userData). */
export function loadAppIcon(defaultFiles: AppIconFiles): void {
  defaults = defaultFiles
  current = readPref()
}

/** Os arquivos do ícone em vigor. */
export function appIconFiles(): AppIconFiles {
  if (current === DEFAULT_APP_ICON) return defaults
  const dir = join(app.getAppPath(), 'resources', 'app-icons', current)
  return { window: join(dir, 'icon.png'), small: join(dir, 'tray.png'), large: join(dir, 'tray-2x.png') }
}

/**
 * O `icon` de uma janela nova. No Windows o padrão fica de fora: sem ele vale
 * o do .exe, que tem todos os tamanhos. O macOS não tem ícone de janela.
 */
export function windowIconOptions(): { icon?: string } {
  const own = process.platform === 'linux' || (process.platform === 'win32' && current !== DEFAULT_APP_ICON)
  return own ? { icon: appIconFiles().window } : {}
}

/**
 * Linux: reenvia o ícone toda vez que a janela aparece. No Wayland o pedido
 * feito com a janela escondida se perde (a superfície só existe na tela).
 */
export function keepWindowIcon(win: BrowserWindow): void {
  if (process.platform !== 'linux') return
  win.on('show', () => {
    if (!win.isDestroyed()) win.setIcon(appIconFiles().window)
  })
}

/** Canais da tela de Aparência. `onChange`: a bandeja e o selo da barra acompanham. */
export function registerAppIcon(getWindow: () => BrowserWindow | null, onChange: () => void): void {
  ipcMain.handle('app-icon:get', () => current)
  ipcMain.handle('app-icon:set', (event, raw: unknown) => {
    const id = parseAppIconId(raw)
    if (!id || !fromWindow(event, getWindow)) return null
    current = id
    savePref(id)
    // No macOS a janela não tem ícone (setIcon nem existe lá).
    if (process.platform !== 'darwin') getWindow()?.setIcon(appIconFiles().window)
    onChange()
    return id
  })
}
