import type { Message } from '../api/messages'
import type { MentionLabels } from '../lib/mentions'
import { stickerUnavailable } from '../lib/messageItem'
import CallInviteCard from '../../call/components/CallInviteCard'
import MessageInviteEmbeds from '../../servers/components/ServerInviteEmbed'
import NameVoteInviteEmbed from '../../namevote/components/NameVoteInviteEmbed'
import NoticeEmbed from '../../moderacao/components/NoticeEmbed'
import MatchInviteEmbed from '../../salinhasEmJogo/components/MatchInviteEmbed'
import MessageEmbeds from '../../linkpreview/components/MessageEmbeds'
import ViewOnceMessage from '../../viewOnce/components/ViewOnceMessage'
import RichContent from '../../botMessages/components/RichContent'
import { authorTag, withShownContent } from '../../botMessages/lib/richMessage'
import MessageText from './MessageText'
import MessageEditor from './MessageEditor'
import MessageAttachments from './MessageAttachments'
import MessageSticker from './MessageSticker'
import MessageGif from './MessageGif'
import PollCard from './PollCard'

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
export default function MessageContent({
  message: received,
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
  const message = withShownContent(received)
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
            labeledLinks={authorTag(message) !== null}
          />
        )
      )}
      {message.call_invite && <CallInviteCard message={message} />}
      {!isEditing && message.content && !message.call_invite && (
        <MessageInviteEmbeds content={message.content} authorId={message.author_id} />
      )}
      {message.content && <NameVoteInviteEmbed content={message.content} authorId={message.author_id} />}
      <MatchInviteEmbed content={message.content} authorId={message.author_id} />
      <NoticeEmbed content={message.content} authorId={message.author_id} />
      <MessageStickerSlot message={message} />
      {message.gif_url && <MessageGif gifUrl={message.gif_url} metadata={message.gif_metadata} />}
      {message.attachments?.length ? (
        <MessageAttachments attachments={message.attachments} copyImages />
      ) : null}
      {message.view_once && <ViewOnceMessage message={message} />}
      <MessageEmbeds message={message} />
      <RichContent message={message} />
      {message.poll && (
        <PollCard poll={message.poll} isAuthor={canEndPoll} onVote={onVote} onEnd={onEndPoll} />
      )}
    </>
  )
}
