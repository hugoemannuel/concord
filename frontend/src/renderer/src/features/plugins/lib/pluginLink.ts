import { IS_WEB } from '../../../shared/lib/config'
import { serverOrigins } from '../../servers/lib/appInviteLink'
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'
import type { LinkClick } from '../../guests/lib/guestLink'

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const WEB_PATH = new RegExp(`^/plugins/(${UUID})/?$`, 'i')

export const pluginPath = (pluginId: string): string => `/plugins/${pluginId}`

/** O link para mandar a alguém: no app web, no próprio endereço (servidor próprio). */
export function pluginLink(pluginId: string, origin = IS_WEB ? location.origin : INVITE_WEB_ORIGIN): string {
  return origin + pluginPath(pluginId)
}

/** O clique do navegador, com o endereço do link em volta (null = não foi num link). */
export function linkClickOf(e: MouseEvent): LinkClick {
  const { target, button, ctrlKey, metaKey, shiftKey, defaultPrevented } = e
  const anchor = (target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]')
  return { href: anchor?.href ?? null, button, ctrlKey, metaKey, shiftKey, defaultPrevented }
}

const isPlain = (c: LinkClick): boolean =>
  c.button === 0 && !c.ctrlKey && !c.metaKey && !c.shiftKey && !c.defaultPrevented

/** Clique num link de plugin nosso → o id (o app abre a tela aqui); senão, null. */
export function pluginIdFromClick(
  click: LinkClick,
  origins: readonly (string | undefined)[] = serverOrigins()
): string | null {
  if (!isPlain(click) || !click.href || !URL.canParse(click.href)) return null
  const url = new URL(click.href)
  const ours = [INVITE_WEB_ORIGIN, ...origins].some((o) => o && URL.canParse(o) && new URL(o).origin === url.origin)
  if (!ours || url.username || url.password) return null
  return WEB_PATH.exec(url.pathname)?.[1]?.toLowerCase() ?? null
}
