import type { Message, ReplyPreview } from '../api/messages'
import Avatar from '../../../shared/ui/Avatar'
import { useServerMemberPaint, useServerNickname } from '../../servers/hooks/useServerNames'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { MessageClock } from './MessageTime'
import ReplyReference from './ReplyReference'
import { useChatStore } from '../store/chatStore'
import { messagePreviewParts } from '../lib/polls'
import { markdownPreview, type Preview } from '../lib/preview'

// Pedaços da linha de mensagem do chat (ver MessageItem).

/** Mensagem de quem você bloqueou: escondida, como no Discord. */
export function BlockedMessageNotice({
  messageId,
  onReveal
}: {
  messageId: string
  onReveal: () => void
}): React.JSX.Element {
  return (
    <div id={`msg-${messageId}`} className="px-4 py-1 text-ds-sm text-faint">
      1 mensagem bloqueada —{' '}
      <button type="button" onClick={onReveal} className="cursor-pointer text-link hover:underline">
        Mostrar
      </button>
    </div>
  )
}

/** Prévia do que foi citado na resposta (anexo, enquete, figurinha, GIF ou texto comum). */
export function replyPreview(
  original: Message | undefined,
  replyTo: ReplyPreview | null | undefined
): Preview {
  if (original) return messagePreviewParts(original)
  return markdownPreview(replyTo?.content || '')
}

/** "Respondendo a…" acima da mensagem, com o avatar, o apelido, a cor e a prévia do que foi respondido. */
export function MessageReplyReference({
  message,
  serverId,
  onJumpToMessage
}: {
  message: Message
  serverId?: string
  onJumpToMessage: (messageId: string) => void
}): React.JSX.Element {
  const room = message.channel_id
    ? `channel:${message.channel_id}`
    : message.conversation_id
      ? `conversation:${message.conversation_id}`
      : null
  const originalMessage = useChatStore((s) => {
    if (!message.reply_to?.id || !room) return undefined
    return s.messagesByRoom[room]?.find((m) => m.id === message.reply_to?.id)
  })

  const replyAuthorId = originalMessage?.author_id ?? message.reply_to?.author_id
  const replyAuthor = originalMessage?.author ?? message.reply_to?.author
  const replyNickname = useServerNickname(serverId, replyAuthorId)
  const replyAuthorPaint = useServerMemberPaint(serverId, replyAuthorId)
  const replyAuthorName = serverDisplayName({ nickname: replyNickname }, replyAuthor)
  const preview = replyPreview(originalMessage, message.reply_to)

  return (
    <ReplyReference
      authorName={message.reply_to ? replyAuthorName : null}
      authorAvatarUrl={replyAuthor?.avatar_url}
      authorId={replyAuthorId}
      authorPaint={replyAuthorPaint}
      preview={preview}
      onJump={() => message.reply_to && onJumpToMessage(message.reply_to.id)}
    />
  )
}

/** Coluna da esquerda: o avatar, ou (agrupada) a hora que aparece ao passar o mouse. */
export function MessageGutter({
  compact,
  message,
  name,
  avatarUrl,
  active = false,
  onOpenProfile
}: {
  compact: boolean
  message: Message
  name: string
  avatarUrl?: string | null
  active?: boolean
  /** Sem ele (webhook, que não tem perfil), a foto não é clicável. */
  onOpenProfile?: (e: React.MouseEvent<HTMLElement>) => void
}): React.JSX.Element {
  if (compact) {
    // Mesma largura do avatar; a hora aparece ao passar o mouse.
    return (
      <MessageClock
        iso={message.created_at}
        className="w-10 shrink-0 select-none self-start pt-[3px] text-center text-ds-xxs font-medium leading-[1.375rem] text-faint opacity-0 group-hover:opacity-100"
      />
    )
  }
  return (
    <button
      type="button"
      onClick={onOpenProfile}
      disabled={!onOpenProfile}
      aria-label={onOpenProfile ? `Perfil de ${name}` : name}
      className="h-10 shrink-0 self-start rounded-full enabled:cursor-pointer"
    >
      <Avatar
        // A foto do webhook é a da mensagem, não a do perfil.
        userId={message.webhook_id ? undefined : message.author_id}
        name={name}
        avatarUrl={avatarUrl}
        decorationUrl={message.author?.avatar_decoration_url}
        active={active}
        size={40}
      />
    </button>
  )
}
