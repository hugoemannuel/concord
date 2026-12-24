// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/lib/addBotLink.ts).
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'

// O link para pôr um bot num servidor: /bots/<id>/adicionar.

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ID = new RegExp(`^${UUID}$`, 'i')
const PATH = new RegExp(`^/bots/(${UUID})/adicionar/?$`, 'i')

export const parseBotId = (raw: string | undefined): string | null => (raw && ID.test(raw) ? raw.toLowerCase() : null)

export const addBotPath = (botId: string): `/bots/${string}/adicionar` => `/bots/${botId}/adicionar`

/** `origin`: o endereço do app web deste servidor. */
export const addBotLink = (botId: string, origin: string = INVITE_WEB_ORIGIN): string => origin + addBotPath(botId)

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw)
  } catch {
    return null
  }
}

const idFromPath = (pathname: string): string | null => PATH.exec(pathname)?.[1]?.toLowerCase() ?? null

/** Link de bot nosso tocado no app → o id (a tela abre aqui); outro link, null (vai para o navegador). */
export function botIdFromLink(href: string, serverUrl: string): string | null {
  const url = parseUrl(href)
  if (!url || url.username || url.password) return null
  const ours = [INVITE_WEB_ORIGIN, serverUrl].some((o) => parseUrl(o)?.origin === url.origin)
  return ours ? idFromPath(url.pathname) : null
}

/** salinha://bots/<id>/adicionar: o endereço que abre o app. */
const DEEP_LINK = new RegExp(`^salinha:/(/bots/${UUID}/adicionar)/?$`, 'i')

/** O que a pessoa colou: o link inteiro (o da web ou o que abre o app) ou só o id. */
export function botIdFromInput(text: string): string | null {
  const raw = text.trim()
  return parseBotId(raw) ?? idFromPath(DEEP_LINK.exec(raw)?.[1] ?? parseUrl(raw)?.pathname ?? '')
}
