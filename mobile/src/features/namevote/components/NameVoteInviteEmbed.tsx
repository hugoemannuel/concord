import { memo, useMemo } from 'react'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { hasNameVoteLink } from '../lib/inviteLink'
import { NameVoteCard } from './NameVoteCard'

/**
 * O convite do Salinha Bot na DM vira o cartão da votação, com o botão que abre a janela. Só nas mensagens do bot
 * (ninguém imita o convite); as outras nem se inscrevem na votação.
 */
export const NameVoteInviteEmbed = memo(function NameVoteInviteEmbed({ content, authorId }: { content: string; authorId: string }) {
  const invite = useMemo(() => authorId === SALINHA_BOT_USER_ID && hasNameVoteLink(content), [authorId, content])
  return invite ? <NameVoteCard action="Votar ou sugerir" /> : null
})
