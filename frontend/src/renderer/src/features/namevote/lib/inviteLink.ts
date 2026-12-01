import { linkify } from '../../chat/lib/linkify'
import type { LinkClick } from '../../servers/lib/inviteClick'

/**
 * O link do convite da votação que o Salinha Bot manda na DM
 * (backend: namevote.InvitePath). Vale em qualquer servidor: o backend monta
 * com o endereço que o app usou.
 */
const PATH = /^\/votacao-nome\/?$/

export function isNameVoteLink(raw: string): boolean {
  try {
    const url = new URL(raw)
    return (url.protocol === 'https:' || url.protocol === 'http:') && PATH.test(url.pathname)
  } catch {
    return false
  }
}

export function hasNameVoteLink(content: string): boolean {
  return linkify(content).some((part) => Boolean(part.href && isNameVoteLink(part.href)))
}

/** Clique simples no link: abre o modal; com teclas ou outro botão, segue o normal. */
export function nameVoteLinkClicked(click: LinkClick): boolean {
  if (click.defaultPrevented || !click.href || click.button !== 0) return false
  if (click.ctrlKey || click.metaKey || click.shiftKey || click.altKey) return false
  return isNameVoteLink(click.href)
}
