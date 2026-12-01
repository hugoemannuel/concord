import { memo, useMemo } from 'react'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { hasNameVoteLink } from '../lib/inviteLink'
import { useNameVoteStore } from '../store/nameVoteStore'
import { NameVoteCardView } from './NameVoteCard'

/** Só o cartão ouve a votação (a contagem muda a cada voto). */
function InviteCard(): React.JSX.Element | null {
  const view = useNameVoteStore((s) => s.view)
  const show = useNameVoteStore((s) => s.show)
  if (!view) return null
  return (
    <div className="mt-2 max-w-xl">
      <NameVoteCardView view={view} onOpen={show} action="Votar ou sugerir" />
    </div>
  )
}

/**
 * O convite do Salinha Bot na DM vira o cartão da votação, com o botão que
 * abre o modal. Só nas mensagens do bot (ninguém imita o convite); as outras
 * mensagens nem se inscrevem na votação.
 */
function NameVoteInviteEmbed({ content, authorId }: { content: string; authorId: string }): React.JSX.Element | null {
  const invite = useMemo(() => authorId === SALINHA_BOT_USER_ID && hasNameVoteLink(content), [authorId, content])
  return invite ? <InviteCard /> : null
}

export default memo(NameVoteInviteEmbed)
