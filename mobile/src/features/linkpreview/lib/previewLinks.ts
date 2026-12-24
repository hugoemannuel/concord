import { API_BASE_URL } from '../../../shared/lib/config'
import { linkify } from '../../chat/lib/linkify'
import { stripCode } from '../../chat/lib/markdown/stripCode'
import { noticeIdFromLink } from '../../moderacao/lib/noticeLink'
import { parseOwnInviteUrl } from '../../servers/lib/inviteLink'

// Mesmas regras do desktop (frontend/.../features/linkpreview/lib/previewLinks.ts).

/** Prévias por mensagem (os primeiros links), como no Discord. */
export const MAX_PREVIEWS = 3

const NAME_VOTE_PATH = /^\/votacao-nome\/?$/

/** <url>: no Discord, os sinais de menor/maior em volta do link tiram a prévia. */
const BRACKETED = /<https?:\/\/[^\s<>]+>/giu

/** Convite da própria Salinha, convite da votação do nome ou aviso do time: cada um já tem o seu cartão. */
function hasOwnCard(href: string, extraOrigins: readonly (string | undefined)[]): boolean {
  return NAME_VOTE_PATH.test(new URL(href).pathname) || noticeIdFromLink(href) !== null || parseOwnInviteUrl(href, extraOrigins) !== null
}

/**
 * Os links da mensagem que ganham cartão: até MAX_PREVIEWS, na ordem, sem repetir, fora de código e de <url>, e
 * sem os convites nossos. `serverOrigins`: o endereço do servidor do build (servidor próprio).
 */
export function previewLinks(content: string, serverOrigins: readonly (string | undefined)[] = [API_BASE_URL]): string[] {
  const links: string[] = []
  for (const part of linkify(stripCode(content).replace(BRACKETED, ' '))) {
    const href = part.href
    if (!href || links.includes(href) || hasOwnCard(href, serverOrigins)) continue
    links.push(href)
    if (links.length === MAX_PREVIEWS) break
  }
  return links
}
