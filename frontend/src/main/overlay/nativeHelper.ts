import { app, net } from 'electron'
import { spawn, type ChildProcess } from 'child_process'
import { existsSync } from 'fs'
import { constants, setPriority } from 'os'
import { mkdir, writeFile } from 'fs/promises'
import { dirname, join } from 'path'
import { helperPath, logAudio } from '../screen/screenAudio'
import { createAvatarStore, fetchAvatarBytes, type AvatarStore } from './overlayAvatars'

// Ligações do overlay nativo com o Electron e o disco: o helper e onde os
// avatares baixados ficam.

export function nativeHelperExists(): boolean {
  return existsSync(helperPath())
}

/** stdin em pipe: é por ele que o estado vai (e, fechado, o helper sai). */
export function startNativeHelper(): ChildProcess {
  return spawn(helperPath(), ['overlay'], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
}

/** Prioridade abaixo do normal (o jogo vence a disputa por CPU); falhou, segue normal. */
export function lowerHelperPriority(pid: number | undefined): void {
  if (!pid) return
  try {
    setPriority(pid, constants.priority.PRIORITY_BELOW_NORMAL)
  } catch {
    // Processo já saiu ou sem permissão: o overlay funciona igual.
  }
}

let store: AvatarStore | null = null

/** Avatares em %TEMP%\salinha-overlay-avatars (um por URL, reaproveitados entre sessões). */
export function overlayAvatarStore(): AvatarStore {
  store ??= createAvatarStore({
    dir: join(app.getPath('temp'), 'salinha-overlay-avatars'),
    download: (url) => fetchAvatarBytes((u) => net.fetch(u), url),
    save: async (file, bytes) => {
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, bytes)
    },
    exists: existsSync,
    log: logAudio
  })
  return store
}
