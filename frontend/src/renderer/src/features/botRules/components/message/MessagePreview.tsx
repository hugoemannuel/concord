import { useMemo } from 'react'
import { API_BASE_URL } from '../../../../shared/lib/config'
import Avatar from '../../../../shared/ui/Avatar'
import type { Bot } from '../../../bots/api/bots'
import AuthorTag from '../../../botMessages/components/AuthorTag'
import { BotButton, BotLink } from '../../../botMessages/components/BotButton'
import EmbedCard from '../../../botMessages/components/EmbedCard'
import { componentRows } from '../../../botMessages/lib/componentView'
import { embedViews } from '../../../botMessages/lib/embedView'
import MessageText from '../../../chat/components/MessageText'
import type { RuleAction } from '../../api/rules'
import { previewOf, type PreviewContext } from '../../lib/preview'

const nothing = (): void => undefined

/** A mensagem como vai aparecer na conversa, com as mesmas peças do chat. */
export default function MessagePreview({
  bot,
  action,
  context
}: {
  bot: Pick<Bot, 'name' | 'avatar_url'>
  action: RuleAction
  context: PreviewContext
}): React.JSX.Element {
  const message = useMemo(() => previewOf(action, context), [action, context])
  const rows = useMemo(() => componentRows(action.components), [action.components])
  const embeds = embedViews(message.embeds, API_BASE_URL)
  const empty = !message.content.trim() && embeds.length === 0
  return (
    <figure className="min-w-0 rounded-lg border border-subtle bg-primary p-3" aria-label="Prévia da mensagem">
      <div className="flex min-w-0 gap-3">
        <Avatar name={bot.name} avatarUrl={bot.avatar_url} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="min-w-0 truncate text-ds-chat font-medium text-strong">{bot.name}</span>
            <AuthorTag tag="BOT" />
          </div>
          {empty ? (
            <p className="text-ds-sm text-faint">A mensagem aparece aqui enquanto você escreve.</p>
          ) : (
            message.content && <MessageText content={message.content} everyone={null} labeledLinks />
          )}
          {embeds.map((view, i) => (
            <EmbedCard key={i} view={view} />
          ))}
          {message.hasImage && <p className="mt-1 text-ds-xs text-muted">A imagem do cartão aparece quando a mensagem sair.</p>}
          {rows.map((row, i) => (
            // Só para ver: sem foco nem clique.
            <div key={i} inert className="mt-2 flex min-w-0 flex-wrap gap-2">
              {row.map((view, j) =>
                view.kind === 'link' ? (
                  <BotLink key={j} view={view} />
                ) : (
                  view.kind === 'button' && <BotButton key={j} view={view} waiting={false} onPress={nothing} />
                )
              )}
            </div>
          ))}
        </div>
      </div>
    </figure>
  )
}
