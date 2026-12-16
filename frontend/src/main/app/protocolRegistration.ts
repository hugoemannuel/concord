// Quem registra o salinha:// no sistema (links de convite). Puro para poder testar.
import { resolve } from 'path'

export interface ProtocolEnv {
  platform: NodeJS.Platform
  packaged: boolean
  /** portable do electron-builder (roda de uma pasta temporária) */
  portable: boolean
  /** pacote da Microsoft Store: o manifesto declara o protocolo (docs/adr/0106) */
  windowsStore: boolean
  argv: readonly string[]
  execPath: string
}

/**
 * Args extras do app.setAsDefaultProtocolClient, ou null para não registrar.
 * O instalador NSIS (build/installer.nsh) já registra; aqui cobre quem instalou
 * antes disso. Portable: registrar apontaria para um .exe que some. Linux: o
 * .desktop registra.
 */
export function protocolRegistration(env: ProtocolEnv): [] | [string, string[]] | null {
  if (env.portable || env.windowsStore) return null
  if (env.packaged) return env.platform === 'win32' || env.platform === 'darwin' ? [] : null
  // Dev no Windows: o electron.exe precisa do caminho do app nos args.
  if (env.platform === 'win32' && env.argv.length >= 2) {
    return [env.execPath, [resolve(env.argv[1])]]
  }
  return null
}
