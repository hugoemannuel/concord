import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { RichContent } from '../../botMessages/components/RichContent'
import { withShownContent } from '../../botMessages/lib/richMessage'
import { CallInviteCard } from '../../call/components/CallInviteCard'
import { MessageEmbeds } from '../../linkpreview/components/MessageEmbeds'
import { MessageInviteEmbeds } from '../../servers/components/invite/MessageInviteEmbeds'
import { NoticeEmbed } from '../../moderacao/components/NoticeEmbed'
import { NameVoteInviteEmbed } from '../../namevote/components/NameVoteInviteEmbed'
import { MatchInviteEmbed } from '../../salinhasEmJogo/components/MatchInviteEmbed'
import { SALINHAS_POST_KIND, SalinhasPost } from '../../salinhasEmJogo/components/SalinhasPost'
import { ViewOnceMessage } from '../../viewOnce/components/ViewOnceMessage'
import type { Message } from '../api/messages'
import { ForwardedFrame } from './ForwardedFrame'
import { stickerUnavailable } from '../lib/stickerSlot'
import { MediaNotice } from './attachments/MediaNotice'
import { useMessageTextInfo } from './markdown/messageTextContext'
import { RichMessageText } from './markdown/RichMessageText'
import { MessageAttachments } from './MessageAttachments'
import { MessageGif } from './MessageGif'
import { useMessageRow } from './messageRowContext'
import { MessageSticker } from './MessageSticker'
import { PollCard } from './PollCard'

/** O conteúdo: texto (com "editada"), figurinha, GIF, anexos e os cartões e botões de bot, dentro do selo de encaminhada quando for. */
export function MessageContent({ message: received }: { message: Message }) {
  // A reserva para app antigo repete o cartão do bot: aqui ela some.
  const message = withShownContent(received)
  const text = useMessageTextInfo()
  const row = useMessageRow()
  if (message.system_kind === SALINHAS_POST_KIND) return <SalinhasPost message={message} />
  return (
    <ForwardedFrame from={message.forwarded_from}>
      {message.content.trim() && !message.call_invite ? (
        <RichMessageText
          message={message}
          labels={text?.labels}
          roleColors={text?.roleColors}
          suffix={message.edited_at ? <Text style={styles.edited}> (editada)</Text> : undefined}
        />
      ) : null}
      <MessageMedia message={message} received={received} />
      <MessageEmbeds message={message} onRemove={row && row.meId === message.author_id ? row.removeEmbeds : undefined} />
      {message.content ? <MessageInviteEmbeds content={message.content} authorId={message.author_id} /> : null}
      {message.content ? <NoticeEmbed content={message.content} authorId={message.author_id} /> : null}
      {message.content ? <NameVoteInviteEmbed content={message.content} authorId={message.author_id} /> : null}
      {message.content ? <MatchInviteEmbed content={message.content} authorId={message.author_id} /> : null}
      <RichContent message={message} />
      <MessagePoll message={message} />
      <CallInviteCard message={message} />
    </ForwardedFrame>
  )
}

/** Figurinha, GIF, anexos e a visualização única. */
function MessageMedia({ message, received }: { message: Message; received: Message }) {
  return (
    <>
      {message.sticker ? <MessageSticker sticker={message.sticker} /> : null}
      {message.deleted_sticker_name ? <Text style={styles.deletedSticker}>:{message.deleted_sticker_name}:</Text> : null}
      {stickerUnavailable(received) ? <MediaNotice text="Figurinha indisponível" size={112} /> : null}
      {message.gif_url ? <MessageGif gifUrl={message.gif_url} metadata={message.gif_metadata} /> : null}
      {message.attachments?.length ? <MessageAttachments attachments={message.attachments} /> : null}
      {message.view_once ? <ViewOnceMessage message={message} /> : null}
    </>
  )
}

/** A enquete: autor ou moderação podem encerrar. */
function MessagePoll({ message }: { message: Message }) {
  const row = useMessageRow()
  if (!message.poll || !row) return null
  return (
    <PollCard
      poll={message.poll}
      canEnd={row.meId === message.author_id || row.canModerate}
      onVote={(ids) => row.votePoll(message, ids)}
      onEnd={() => row.endPoll(message)}
    />
  )
}

const styles = StyleSheet.create({
  deletedSticker: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 22 },
  edited: { color: colors.textFaint, fontSize: fontSize.xs }
})
