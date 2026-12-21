import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { MessageAttachments } from './MessageAttachments'
import { MessageGif } from './MessageGif'
import { MessageSticker } from './MessageSticker'
import { RichMessageText } from './markdown/RichMessageText'
import { useMessageTextInfo } from './markdown/messageTextContext'
import { dayLabelText, timeLabel } from '../lib/dayLabel'
import type { GroupedMessage } from '../lib/messageGroups'
import { isMaestroMessageKind } from '../../music/lib/music'
import { MusicMessage } from '../../music/components/MusicMessage'
import { RoleIcon } from '../../servers/components/roles/RoleIcon'
import { ProfileTap } from '../../profile/components/ProfileTap'
import { ForwardedFrame } from './ForwardedFrame'
import { useAuthorName } from '../hooks/useAuthorName'
import { useMessageRow } from './messageRowContext'
import { ReactionChips } from './ReactionChips'
import { ReplyReference } from './ReplyReference'
import { MessageEmbeds } from '../../linkpreview/components/MessageEmbeds'
import { MessageInviteEmbeds } from '../../servers/components/invite/MessageInviteEmbeds'
import { CallInviteCard } from '../../call/components/CallInviteCard'
import { PollCard } from './PollCard'
import { DisappearingNotice } from '../../disappearing/components/DisappearingNotice'
import { ExpiryMark } from '../../disappearing/components/ExpiryMark'
import { TopicCard } from '../../topics/components/TopicCard'
import { ViewOnceMessage } from '../../viewOnce/components/ViewOnceMessage'

interface MessageItemProps {
  item: GroupedMessage
  timeZone?: string
  /** Tocar no avatar ou no nome do autor abre o perfil dele. */
  onOpenProfile?: (userId: string) => void
}

export function MessageItem({ item, timeZone, onOpenProfile }: MessageItemProps) {
  const { message, dayLabel } = item
  const name = useAuthorName(message)
  if (isMaestroMessageKind(message.system_kind)) {
    return <MusicMessage content={message.content} createdAt={message.created_at} timeZone={timeZone} />
  }
  return (
    <View>
      {dayLabel ? (
        <View style={styles.day}>
          <View style={styles.line} />
          <Text style={styles.dayText}>{dayLabelText(dayLabel)}</Text>
          <View style={styles.line} />
        </View>
      ) : null}
      {message.system_kind === 'disappearing' ? <DisappearingNotice message={message} /> : <MessageRow item={item} name={name} timeZone={timeZone} onOpenProfile={onOpenProfile} />}
    </View>
  )
}

/** A linha da mensagem: segurar o dedo abre o menu (como na web no celular); em cima a citação, embaixo as reações. */
function MessageRow({ item, name, timeZone, onOpenProfile }: { item: GroupedMessage; name: string; timeZone?: string; onOpenProfile?: (userId: string) => void }) {
  const { message, showHeader } = item
  const row = useMessageRow()
  const text = useMessageTextInfo()
  const highlighted = row?.highlightedId === message.id
  const mentioned = Boolean(text?.mentionsMe(message))
  return (
    <Pressable
      onLongPress={row ? () => row.openMenu(message) : undefined}
      delayLongPress={300}
      accessibilityHint={row ? 'Toque duas vezes e segure para ver as ações da mensagem' : undefined}
      style={({ pressed }) => [showHeader && styles.withHeader, mentioned && styles.mentioned, (pressed || highlighted) && styles.highlight]}
    >
      {row ? <ReplyReference message={message} original={message.reply_to ? row.findMessage(message.reply_to.id) : undefined} onJump={row.jumpTo} /> : null}
      <View style={styles.row}>
        <View style={styles.gutter}>
          {showHeader ? (
            <ProfileTap userId={message.author_id} label={name} onOpen={onOpenProfile}>
              <Avatar name={name} uri={message.author?.avatar_url} size={40} decorationUrl={message.author?.avatar_decoration_url} />
            </ProfileTap>
          ) : (
            <ExpiryMark expiresAt={message.expires_at} />
          )}
        </View>
        <View style={styles.body}>
          {showHeader ? (
            <View style={styles.head}>
              <AuthorName userId={message.author_id} name={name} onOpenProfile={onOpenProfile} />
              <Text style={styles.time}>{timeLabel(message.created_at, new Date(), timeZone)}</Text>
              <ExpiryMark expiresAt={message.expires_at} />
            </View>
          ) : null}
          <MessageBody message={message} />
          {message.topic ? <TopicCard topic={message.topic} /> : null}
          {row && message.reactions?.length ? (
            <ReactionChips
              reactions={message.reactions}
              meId={row.meId}
              canReact={row.canReact}
              onToggle={(emoji) => row.toggleReaction(message, emoji)}
              onAdd={() => row.addReaction(message)}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

/** O nome do autor, na cor do cargo e com o ícone dele quando a mensagem é de um canal. */
function AuthorName({ userId, name, onOpenProfile }: { userId: string; name: string; onOpenProfile?: (userId: string) => void }) {
  const look = useMessageTextInfo()?.looks?.get(userId)
  return (
    <>
      <ProfileTap userId={userId} label={name} onOpen={onOpenProfile}>
        <Text style={[styles.author, look?.color ? { color: look.color } : null]}>{name}</Text>
      </ProfileTap>
      <RoleIcon role={look?.iconRole} />
    </>
  )
}

/** O conteúdo: texto (com "editada"), figurinha, GIF e anexos, dentro do selo de encaminhada quando for. */
function MessageBody({ message }: { message: GroupedMessage['message'] }) {
  const text = useMessageTextInfo()
  const row = useMessageRow()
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
      <MessageMedia message={message} />
      <MessageEmbeds message={message} onRemove={row && row.meId === message.author_id ? row.removeEmbeds : undefined} />
      {message.content ? <MessageInviteEmbeds content={message.content} authorId={message.author_id} /> : null}
      <MessagePoll message={message} />
      <CallInviteCard message={message} />
    </ForwardedFrame>
  )
}

/** Figurinha, GIF, anexos e a visualização única. */
function MessageMedia({ message }: { message: GroupedMessage['message'] }) {
  return (
    <>
      {message.sticker ? <MessageSticker sticker={message.sticker} /> : null}
      {message.deleted_sticker_name ? <Text style={styles.deletedSticker}>:{message.deleted_sticker_name}:</Text> : null}
      {message.gif_url ? <MessageGif gifUrl={message.gif_url} metadata={message.gif_metadata} /> : null}
      {message.attachments?.length ? <MessageAttachments attachments={message.attachments} /> : null}
      {message.view_once ? <ViewOnceMessage message={message} /> : null}
    </>
  )
}

/** A enquete: autor ou moderação podem encerrar. */
function MessagePoll({ message }: { message: GroupedMessage['message'] }) {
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
  row: { flexDirection: 'row', paddingHorizontal: spacing.md, paddingVertical: 1 },
  withHeader: { marginTop: spacing.md },
  // Em destaque (segurando, menu aberto, respondendo, editando): o fundo do hover do desktop.
  highlight: { backgroundColor: 'rgba(255,255,255,0.04)' },
  // Mencionou você (@nick, resposta, @all, cargo): a faixa amarela do desktop.
  mentioned: { borderLeftWidth: 2, borderLeftColor: colors.yellow, backgroundColor: 'rgba(240,178,50,0.1)' },
  gutter: { width: 40, marginRight: spacing.md, alignItems: 'center', paddingTop: 4 },
  body: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  author: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  time: { color: colors.textFaint, fontSize: fontSize.xs },
  deletedSticker: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 22 },
  edited: { color: colors.textFaint, fontSize: fontSize.xs },
  day: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginTop: spacing.lg },
  line: { flex: 1, height: 1, backgroundColor: colors.borderSubtle },
  dayText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }
})
