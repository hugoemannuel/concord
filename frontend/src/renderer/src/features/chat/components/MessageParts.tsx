import { formatMessageDateTime } from '../lib/messageDateTime'
import type { Message, ReplyPreview } from '../api/messages'
import type { MentionLabels } from '../lib/mentions'
import { stickerUnavailable } from '../lib/messageItem'
import Avatar from '../../../shared/ui/Avatar'
import StyledName from '../../profile/components/StyledName'
import { useServerMemberPaint, useServerNickname } from '../../servers/hooks/useServerNames'
import { serverDisplayName } from '../../servers/lib/serverNames'
import RoleIcon from '../../servers/components/RoleIcon'
import type { RoleIconView } from '../../servers/lib/memberLook'
import type { RolePaint } from '../../servers/lib/rolePaint'
import { PinIcon } from '../../../shared/ui/icons'
import MessageText from './MessageText'
import { MessageClock, MessageTime } from './MessageTime'
import MessageEditor from './MessageEditor'
import ReplyReference from './ReplyReference'
import PollCard from './PollCard'
import CallInviteCard from '../../call/components/CallInviteCard'
import MessageInviteEmbeds from '../../servers/components/ServerInviteEmbed'
import NameVoteInviteEmbed from '../../namevote/components/NameVoteInviteEmbed'
import MatchInviteEmbed from '../../salinhasEmJogo/components/MatchInviteEmbed'
import MessageAttachments from './MessageAttachments'
import MessageSticker from './MessageSticker'
import MessageGif from './MessageGif'
import MessageEmbeds from '../../linkpreview/components/MessageEmbeds'
import TTSBadge from '../../tts/components/TTSBadge'
import { useChatStore } from '../store/chatStore'
import UserServerTag from '../../serverprofile/components/ServerTagChip'
import { messagePreviewParts } from '../lib/polls'
import { markdownPreview, type Preview } from '../lib/preview'
import ViewOnceMessage from '../../viewOnce/components/ViewOnceMessage'
import ExpiryMark from '../../disappearing/components/ExpiryMark'

// Pedaços da linha de mensagem do chat (ver MessageItem).

function formatEditedAt(iso: string): string {
  const when = formatMessageDateTime(iso)
  return `Editada em ${when}`
}

/** TTS, "(editada)" e "fixada" ao lado do nome (ou sozinhos, na linha agrupada). */
export function MessageBadges({ message }: { message: Message }): React.JSX.Element {
  return (
    <>
      <TTSBadge show={message.tts} />
      <ExpiryMark expiresAt={message.expires_at} />
      {message.edited_at && (
        <span className="text-ds-xs text-faint" title={formatEditedAt(message.edited_at)}>
          (editada)
        </span>
      )}
      {message.pinned_at && (
        <span
          className="flex items-center gap-0.5 text-ds-xs text-warning font-medium"
          title="Mensagem fixada"
        >
          <PinIcon className="h-3 w-3" />
          <span>fixada</span>
        </span>
      )}
    </>
  )
}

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
  onOpenProfile: (e: React.MouseEvent<HTMLElement>) => void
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
      aria-label={`Perfil de ${name}`}
      className="h-10 shrink-0 cursor-pointer self-start rounded-full"
    >
      <Avatar
        userId={message.author_id}
        name={name}
        avatarUrl={avatarUrl}
        decorationUrl={message.author?.avatar_decoration_url}
        active={active}
        size={40}
      />
    </button>
  )
}

/** Nome (com apelido, cor e ícone do cargo), hora e selos; na linha agrupada só os selos. */
export function MessageHeader({
  compact,
  message,
  name,
  nickname,
  paint,
  iconRole,
  onOpenProfile
}: {
  compact: boolean
  message: Message
  name: string
  nickname?: string | null
  /** Cor do cargo do autor no servidor. */
  paint?: RolePaint
  /** Cargo do autor com ícone. */
  iconRole?: RoleIconView
  onOpenProfile: (e: React.MouseEvent<HTMLElement>) => void
}): React.JSX.Element | null {
  if (compact) {
    return message.tts || message.edited_at || message.pinned_at || message.expires_at ? (
      <div className="flex items-baseline gap-2">
        <MessageBadges message={message} />
      </div>
    ) : null
  }
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      {/* Nome longo: corta com reticências (no celular ele quebrava centralizado). */}
      <button
        type="button"
        onClick={onOpenProfile}
        style={paint && { color: paint.color }}
        className={`min-w-0 cursor-pointer truncate text-left text-ds-chat font-medium hover:underline ${
          paint ? '' : 'text-strong'
        }`}
      >
        <StyledName
          name={name}
          userId={message.author_id}
          style={nickname ? null : message.author?.name_style}
          rolePaint={paint}
        />
      </button>
      <RoleIcon role={iconRole} className="self-center" />
      <UserServerTag userId={message.author_id} className="self-center" />
      <MessageTime
        iso={message.created_at}
        className="shrink-0 text-ds-xs font-medium text-faint"
      />
      <MessageBadges message={message} />
    </div>
  )
}

/** Figurinha; apagada na origem, o :nome:; ou o aviso de "Figurinha indisponível". */
function MessageStickerSlot({ message }: { message: Message }): React.JSX.Element | null {
  if (message.sticker) return <MessageSticker sticker={message.sticker} />
  if (message.deleted_sticker_name) {
    return <p className="text-ds-chat text-muted">:{message.deleted_sticker_name}:</p>
  }
  if (!stickerUnavailable(message)) return null
  return (
    <div className="my-1 flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-white/10 bg-white/5 p-2 text-center text-ds-xs text-faint">
      Figurinha indisponível
    </div>
  )
}

/** Texto (ou o editor), cartão de convite, figurinha, GIF, anexos, prévias de link e enquete. */
export function MessageContent({
  message,
  mentionLabels,
  isEditing,
  savingEdit,
  onSaveEdit,
  onCancelEdit,
  canEndPoll,
  onVote,
  onEndPoll
}: {
  message: Message
  mentionLabels?: MentionLabels
  isEditing: boolean
  savingEdit: boolean
  onSaveEdit: (draft: string) => void
  onCancelEdit: () => void
  /** Autor ou moderação: encerra a enquete. */
  canEndPoll: boolean
  onVote: (answerIds: number[]) => Promise<void>
  onEndPoll: () => Promise<void>
}): React.JSX.Element {
  return (
    <>
      {isEditing ? (
        <MessageEditor
          initial={message.content}
          saving={savingEdit}
          onSave={onSaveEdit}
          onCancel={onCancelEdit}
        />
      ) : (
        message.content &&
        !message.call_invite && (
          <MessageText
            content={message.content}
            everyone={message.mention_everyone ?? null}
            mentionRoles={message.mention_roles}
            mentionLabels={mentionLabels}
          />
        )
      )}
      {message.call_invite && <CallInviteCard message={message} />}
      {!isEditing && message.content && !message.call_invite && (
        <MessageInviteEmbeds content={message.content} authorId={message.author_id} />
      )}
      {message.content && <NameVoteInviteEmbed content={message.content} authorId={message.author_id} />}
      <MatchInviteEmbed content={message.content} authorId={message.author_id} />
      <MessageStickerSlot message={message} />
      {message.gif_url && <MessageGif gifUrl={message.gif_url} metadata={message.gif_metadata} />}
      {message.attachments?.length ? (
        <MessageAttachments attachments={message.attachments} copyImages />
      ) : null}
      {message.view_once && <ViewOnceMessage message={message} />}
      <MessageEmbeds message={message} />
      {message.poll && (
        <PollCard poll={message.poll} isAuthor={canEndPoll} onVote={onVote} onEnd={onEndPoll} />
      )}
    </>
  )
}
