import { linkify } from '../../chat/lib/linkify'

/** O link da partida que o Salinha Bot manda na DM (backend: salinhasemjogo.MatchPath). */
const PATH = /^\/salinhas\/([0-9a-f-]{36})\/?$/i

export function matchIdFromLink(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return PATH.exec(url.pathname)?.[1] ?? null
  } catch {
    return null
  }
}

/** O id da primeira partida linkada na mensagem, ou null. */
export function matchIdInMessage(content: string): string | null {
  for (const part of linkify(content)) {
    const id = part.href ? matchIdFromLink(part.href) : null
    if (id) return id
  }
  return null
}

/** O texto do post sem a linha do link (o link vira o cartão). */
export function postText(content: string): string {
  return content
    .split('\n')
    .filter((line) => matchIdFromLink(line.trim()) === null)
    .join('\n')
    .trim()
}
