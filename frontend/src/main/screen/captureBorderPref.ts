import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

// Preferência opt-in (Windows, Issue #665): ocultar borda amarela ao transmitir.
// Lida no import de captureSwitches antes do `app.setPath('userData', …/Concord)`
// do index.ts, seguindo o mesmo caminho de hevcDecodeMark.ts.

interface CaptureBorderPref {
  hideBorder: boolean
}

export const captureBorderPrefPath = (): string =>
  join(app.getPath('appData'), 'Concord', 'screen-capture-border.json')

/** Interpreta o JSON salvo; qualquer valor inesperado volta para false (WGC ativo). */
export function parseHideCaptureBorder(value: unknown): boolean {
  return (value as Partial<CaptureBorderPref> | null)?.hideBorder === true
}

export function readHideCaptureBorder(): boolean {
  try {
    return parseHideCaptureBorder(JSON.parse(readFileSync(captureBorderPrefPath(), 'utf8')))
  } catch {
    return false
  }
}

export function saveHideCaptureBorder(hideBorder: boolean): boolean {
  try {
    const file = captureBorderPrefPath()
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify({ hideBorder }))
    return true
  } catch {
    return false
  }
}
