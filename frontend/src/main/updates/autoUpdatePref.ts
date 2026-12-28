// Preferência "Atualização automática": instala e reinicia assim que uma versão
// nova termina de baixar e passa na verificação de assinatura. Gravada na pasta
// de dados do app; desligada por padrão (opt-in).
import { app, BrowserWindow, ipcMain } from 'electron'
import { readFileSync } from 'fs'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import { fromWindow, parseBoolean } from '../window/ipcGuard'

const prefsPath = (): string => join(app.getPath('userData'), 'update-prefs.json')

export function parseAutoUpdatePref(raw: unknown): boolean {
  return (
    typeof raw === 'object' &&
    raw !== null &&
    (raw as { autoInstall?: unknown }).autoInstall === true
  )
}

export function readAutoUpdateEnabled(): boolean {
  try {
    return parseAutoUpdatePref(JSON.parse(readFileSync(prefsPath(), 'utf8')))
  } catch {
    return false
  }
}

export async function writeAutoUpdateEnabled(enabled: boolean): Promise<void> {
  try {
    await writeFile(prefsPath(), JSON.stringify({ autoInstall: enabled }))
  } catch {
    // sem onde gravar: fica só nesta sessão
  }
}

export interface AutoUpdatePref {
  enabled(): boolean
}

export function registerAutoUpdatePref(
  getWindow: () => BrowserWindow | null,
  supported: () => boolean
): AutoUpdatePref {
  let enabled = readAutoUpdateEnabled()

  ipcMain.handle('update:auto-install', () => (supported() ? enabled : null))
  ipcMain.handle('update:set-auto-install', (event, raw: unknown) => {
    const value = parseBoolean(raw)
    if (!fromWindow(event, getWindow) || value === null || !supported()) return null
    enabled = value
    void writeAutoUpdateEnabled(enabled)
    return enabled
  })

  return { enabled: () => enabled }
}
