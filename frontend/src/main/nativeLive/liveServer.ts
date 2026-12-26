import { deriveServerUrls } from '../../renderer/src/shared/lib/serverUrl'

// Para onde a live nativa pode ir: só o LiveKit do servidor da Salinha (o do
// build ou um alternativo). Sem isso, um script malicioso na página mandaria a
// tela da pessoa para outro servidor.

/** `servers`: os endereços do build; vazio (dev) = o backend local. */
export function isOwnLiveServer(url: string, servers: readonly string[]): boolean {
  let origin: string
  try {
    origin = new URL(url).origin
  } catch {
    return false
  }
  const own = servers.length > 0 ? servers : [undefined]
  return own.some((server) => new URL(deriveServerUrls(server).liveKitUrl).origin === origin)
}
