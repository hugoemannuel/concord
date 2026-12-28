import { linkify } from '../../chat/lib/linkify'

// Adaptado do desktop (frontend/.../features/namevote/lib/inviteLink.ts).

/** O link do convite que o Salinha Bot manda na DM. Vale em qualquer servidor: o backend monta com o endereço que o app usou. */
const PATH = /^\/votacao-nome\/?$/

export function isNameVoteLink(raw: string): boolean {
  try {
    const url = new URL(raw)
    return (url.protocol === 'https:' || url.protocol === 'http:') && PATH.test(url.pathname)
  } catch {
    return false
  }
}

export const hasNameVoteLink = (content: string): boolean => linkify(content).some((part) => Boolean(part.href && isNameVoteLink(part.href)))
