import type { LinkClick } from '../../guests/lib/guestLink'
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'
import { parseUrl } from '../../../shared/lib/parseUrl'

// Endereço do app web colado numa conversa (servidor, canal, tópico, grupo, Propostas, Rank...): é uma tela que
// este app também tem. Convite, visitante, bot e votação do nome têm a confirmação deles, em outro lugar. Puro.

const ID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'

/** Só as telas daqui: um link de fora não escolhe outra rota do app. */
const SCREENS = [
  '',
  'friends',
  'proposals',
  'changelog',
  'ranking',
  `servers/${ID}(?:/channels/${ID}(?:/topicos/${ID})?)?`,
  `dm/(?:c/)?${ID}`,
  `plugins/${ID}`,
  `salinhas/${ID}`,
  `aviso/${ID}`,
  `lembrete/${ID}`,
  'favoritas(?:/[a-z]+)?',
  `melhorias(?:/servidores-de-jogos|/salinhas-em-jogo(?:/${ID})?)?`,
  '(?:time|admin|observabilidade)(?:/[a-z-]+)?'
]
const PATH = new RegExp(`^/(?:${SCREENS.join('|')})/?$`, 'i')

/**
 * O clique do navegador, com o endereço do link em volta. Só os links que sairiam do app (target="_blank"): os das
 * nossas telas (<Link>) já navegam aqui dentro. null = não foi num link desses.
 */
export function linkClickOf(e: MouseEvent): LinkClick {
  const { target, button, ctrlKey, metaKey, shiftKey, defaultPrevented } = e
  const anchor = (target as Element | null)?.closest?.<HTMLAnchorElement>('a[href][target="_blank"]')
  return { href: anchor?.href ?? null, button, ctrlKey, metaKey, shiftKey, defaultPrevented }
}

const originOf = (raw: string | undefined): string | null => (raw ? (parseUrl(raw)?.origin ?? null) : null)

const isPlain = (c: LinkClick): boolean =>
  c.button === 0 && !c.ctrlKey && !c.metaKey && !c.shiftKey && !c.defaultPrevented

/** O endereço é de uma tela nossa? → o caminho dela no app; senão, null (abre no navegador). */
export function appPathFromUrl(raw: string, origins: readonly (string | undefined)[]): string | null {
  const url = parseUrl(raw)
  if (!url) return null
  const ours = [INVITE_WEB_ORIGIN, ...origins].some((o) => originOf(o) === url.origin)
  if (!ours || url.username || url.password || !PATH.test(url.pathname)) return null
  return url.pathname + url.search
}

/** Clique simples num endereço nosso; com Ctrl, Shift ou o botão do meio, a pessoa quer outra janela. */
export function appPathFromClick(click: LinkClick, origins: readonly (string | undefined)[]): string | null {
  return isPlain(click) && click.href ? appPathFromUrl(click.href, origins) : null
}

const SERVER = new RegExp(`^/servers/(${ID})`, 'i')

/** O servidor a que o caminho leva, ou null. */
export const serverIdOfPath = (path: string): string | null => SERVER.exec(path)?.[1]?.toLowerCase() ?? null
