// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/pluginLink.ts): aqui o link chega tocado no chat ou pelo salinha://.
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ID = new RegExp(`^${UUID}$`, 'i')
const WEB_PATH = new RegExp(`^/plugins/(${UUID})/?$`, 'i')

export const parsePluginId = (raw: string | undefined): string | null => (raw && ID.test(raw) ? raw.toLowerCase() : null)

export const pluginPath = (pluginId: string): `/plugins/${string}` => `/plugins/${pluginId}`

/** O link para mandar a alguém. */
export const pluginLink = (pluginId: string, origin: string = INVITE_WEB_ORIGIN): string => origin + pluginPath(pluginId)

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw)
  } catch {
    return null
  }
}

/** Link de plugin nosso tocado no app → o id (a tela abre aqui); senão, null (vai para o navegador). */
export function pluginIdFromLink(href: string, serverUrl: string): string | null {
  const url = parseUrl(href)
  if (!url || url.username || url.password) return null
  const ours = [INVITE_WEB_ORIGIN, serverUrl].some((o) => parseUrl(o)?.origin === url.origin)
  return ours ? (WEB_PATH.exec(url.pathname)?.[1]?.toLowerCase() ?? null) : null
}
