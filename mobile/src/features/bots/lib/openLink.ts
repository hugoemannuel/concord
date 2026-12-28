import { router } from 'expo-router'
import { API_BASE_URL } from '../../../shared/lib/config'
import { openWeb } from '../../../shared/lib/openWeb'
import { incomingLink, isHomeLink } from '../../links/lib/incomingLink'
import { isNameVoteLink } from '../../namevote/lib/inviteLink'
import { openNameVote } from '../../namevote/store/nameVoteStore'

/**
 * Link tocado no app (já conferido por safeHref): o de uma tela da Salinha (convite, servidor, canal, visita...)
 * abre a tela; o de outro site, uma aba por cima do app.
 */
export function openLink(href: string): void {
  if (isNameVoteLink(href) && openNameVote()) return
  const link = incomingLink(href, API_BASE_URL)
  if (link) router.push(link.path as never)
  else if (isHomeLink(href, API_BASE_URL)) router.dismissTo('/')
  else openWeb(href)
}
