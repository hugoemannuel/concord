import { API_BASE_URL } from '../../../shared/lib/config'
import { linkify } from '../../chat/lib/linkify'
import { stripCode } from '../../chat/lib/markdown/stripCode'

// Mesmas regras do desktop (frontend/.../features/linkpreview/lib/previewLinks.ts).

/** Prévias por mensagem (os primeiros links), como no Discord. */
export const MAX_PREVIEWS = 3

/** Onde o app web mora e o site de download: os convites nossos saem daqui. */
const OWN_ORIGINS = ['https://app-salinha.bhrx.com.br', 'https://salinha.bhrx.com.br']
const INVITE_PATH = /^\/convite\/[A-Za-z0-9]{4,16}\/?$/
const NAME_VOTE_PATH = /^\/votacao-nome\/?$/

/** <url>: no Discord, os sinais de menor/maior em volta do link tiram a prévia. */
const BRACKETED = /<https?:\/\/[^\s<>]+>/giu

function originOf(raw: string | undefined): string | null {
  try {
    return raw ? new URL(raw).origin : null
  } catch {
    return null
  }
}

/** Convite da própria Salinha (já tem o cartão do servidor) ou o convite da votação do nome (cartão dele). */
function hasOwnCard(href: string, extraOrigins: readonly (string | undefined)[]): boolean {
  const url = new URL(href)
  if (NAME_VOTE_PATH.test(url.pathname)) return true
  const own = new Set([...OWN_ORIGINS, ...extraOrigins.map(originOf)].filter(Boolean))
  return own.has(url.origin) && INVITE_PATH.test(url.pathname)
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
