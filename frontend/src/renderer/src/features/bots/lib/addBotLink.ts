import type { LinkClick } from '../../guests/lib/guestLink'
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'
import { parseUrl } from '../../../shared/lib/parseUrl'

// O link para pôr um bot num servidor: /bots/<id>/adicionar.

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ID = new RegExp(`^${UUID}$`, 'i')
const PATH = new RegExp(`^/bots/(${UUID})/adicionar/?$`, 'i')

export const parseBotId = (raw: string | undefined): string | null => (raw && ID.test(raw) ? raw.toLowerCase() : null)

export const addBotPath = (botId: string): string => `/bots/${botId}/adicionar`

/** `origin`: o endereço do app web deste servidor (servidor próprio tem o dele). */
export function addBotLink(botId: string, origin: string): string {
  return origin + addBotPath(botId)
}

const idFromPath = (pathname: string): string | null => PATH.exec(pathname)?.[1]?.toLowerCase() ?? null

const originOf = (raw: string | undefined): string | null => (raw ? (parseUrl(raw)?.origin ?? null) : null)

const isPlain = (c: LinkClick): boolean =>
  c.button === 0 && !c.ctrlKey && !c.metaKey && !c.shiftKey && !c.defaultPrevented

/** Clique num link de bot nosso → o id (o app abre a tela aqui); senão, null. */
export function botIdFromClick(click: LinkClick, origins: readonly (string | undefined)[]): string | null {
  const url = isPlain(click) && click.href ? parseUrl(click.href) : null
  if (!url) return null
  const ours = [INVITE_WEB_ORIGIN, ...origins].some((o) => originOf(o) === url.origin)
  return ours && !url.username && !url.password ? idFromPath(url.pathname) : null
}

/** O que a pessoa colou: o link inteiro ou só o id. */
export function botIdFromInput(text: string): string | null {
  const raw = text.trim()
  const url = parseUrl(raw)
  return parseBotId(raw) ?? (url && idFromPath(url.pathname))
}
