import { useShallow } from 'zustand/react/shallow'
import Avatar from '../../../shared/ui/Avatar'
import Spinner from '../../../shared/ui/Spinner'
import { AlertCircleIcon, EyeIcon } from '../../../shared/ui/icons'
import MessageText from '../../chat/components/MessageText'
import { shownContent } from '../lib/richMessage'
import {
  useInteractionStore,
  type EphemeralReply,
  type PendingInteraction
} from '../store/interactionStore'
import AuthorTag from './AuthorTag'
import RichContent from './RichContent'

const ACTION = 'focus-ring cursor-pointer rounded text-link hover:underline max-md:py-2'

/** Resposta efêmera: a mensagem do bot com o aviso de que só eu vejo. */
function EphemeralMessage({ reply }: { reply: EphemeralReply }): React.JSX.Element {
  const { message, room, interactionId } = reply
  const name = message.author?.display_name ?? 'Bot'
  const text = shownContent(message)
  return (
    <li className="mx-2 my-1 flex gap-3 rounded-lg border border-subtle bg-fg/[0.03] px-2 py-2.5">
      <Avatar name={name} avatarUrl={message.author?.avatar_url} size={40} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="min-w-0 truncate text-ds-chat font-medium text-strong">{name}</span>
          <AuthorTag tag="BOT" />
        </div>
        {text && <MessageText content={text} everyone={null} labeledLinks />}
        <RichContent message={message} room={room} interactionId={interactionId} />
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-ds-xs text-muted">
          <EyeIcon size={12} />
          <span>Só você pode ver</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => useInteractionStore.getState().dismissReply(message.id)}
            className={ACTION}
          >
            Dispensar
          </button>
        </p>
      </div>
    </li>
  )
}

/** Comando que o bot não respondeu: o motivo, tentar de novo ou dispensar. */
function FailedCommand({ item }: { item: PendingInteraction }): React.JSX.Element {
  const { retry, dismissPending } = useInteractionStore.getState()
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-ds-sm">
      <AlertCircleIcon size={16} className="shrink-0 text-danger" />
      <span className="font-medium text-brand">{item.label}</span>
      <span className="text-danger">{item.error}</span>
      <button type="button" onClick={() => void retry(item.key)} className={ACTION}>
        Tentar de novo
      </button>
      <button type="button" onClick={() => dismissPending(item.key)} className={ACTION}>
        Dispensar
      </button>
    </div>
  )
}

function CommandStatus({ item }: { item: PendingInteraction }): React.JSX.Element {
  if (item.status === 'failed') return <FailedCommand item={item} />
  const doing = item.status === 'deferred' ? 'está pensando…' : 'recebeu o comando…'
  return (
    <p className="flex min-w-0 items-center gap-2 text-ds-sm text-muted">
      <Spinner />
      <span className="min-w-0 break-words">
        <span className="font-medium text-brand">{item.label}</span> {item.bot.display_name} {doing}
      </span>
    </p>
  )
}

/** Fim da conversa: comandos que esperam o bot e as respostas que só eu vejo (não ficam salvas). */
export default function BotReplies({ room }: { room: string }): React.JSX.Element {
  const waiting = useInteractionStore(
    useShallow((s) => s.pending.filter((p) => p.room === room && p.kind === 'command'))
  )
  const replies = useInteractionStore(useShallow((s) => s.replies.filter((r) => r.room === room)))
  // A lista fica montada mesmo vazia: é ela que avisa o leitor de tela do que chega.
  return (
    <ul aria-label="Respostas de bots" aria-live="polite" className="flex flex-col">
      {replies.map((reply) => (
        <EphemeralMessage key={reply.message.id} reply={reply} />
      ))}
      {waiting.map((item) => (
        <li key={item.key} className="px-4 py-1.5 pl-[4.25rem] max-md:pl-4">
          <CommandStatus item={item} />
        </li>
      ))}
    </ul>
  )
}
