import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, spacing, veil } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { SwipeAction } from '../../../shared/ui/SwipeAction'
import { useMessageTextInfo } from './markdown/messageTextContext'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { SALINHAS_POST_KIND } from '../../salinhasEmJogo/components/SalinhasPost'
import type { Message } from '../api/messages'
import type { GroupedMessage } from '../lib/messageGroups'
import { isMaestroMessageKind } from '../../music/lib/music'
import { MusicMessage } from '../../music/components/MusicMessage'
import { withServerLook } from '../../memberProfiles/lib/memberProfile'
import { ProfileTap } from '../../profile/components/ProfileTap'
import { useAuthorName } from '../hooks/useAuthorName'
import { useMessageRow } from './messageRowContext'
import { InteractionLine } from '../../botMessages/components/InteractionLine'
import { MessageContent } from './MessageContent'
import { MessageHeader, personIdOf, PinnedBadge } from './MessageHeader'
import { BlockedMessageNotice, DayDivider } from './MessageNotices'
import { ReactionChips } from './ReactionChips'
import { ReplyReference } from './ReplyReference'
import { SystemMessage } from './SystemMessage'
import { DisappearingNotice } from '../../disappearing/components/DisappearingNotice'
import { ExpiryMark } from '../../disappearing/components/ExpiryMark'
import { TopicCard } from '../../topics/components/TopicCard'

interface MessageItemProps {
  item: GroupedMessage
  timeZone?: string
  /** Tocar no avatar ou no nome do autor abre o perfil dele. */
  onOpenProfile?: (userId: string) => void
}

/** Uma mensagem do chat, com o separador quando ela abre um dia novo. */
export function MessageItem({ item, timeZone, onOpenProfile }: MessageItemProps) {
  return (
    <View>
      {item.dayLabel ? <DayDivider day={item.dayLabel} /> : null}
      <MessageBody item={item} timeZone={timeZone} onOpenProfile={onOpenProfile} />
    </View>
  )
}

/** De sistema (Maestro, temporárias, o próprio servidor) ou de uma pessoa. */
function MessageBody({ item, timeZone, onOpenProfile }: MessageItemProps) {
  const { message } = item
  const kind = message.system_kind
  if (isMaestroMessageKind(kind)) return <MusicMessage content={message.content} createdAt={message.created_at} timeZone={timeZone} />
  if (kind === 'disappearing') return <DisappearingNotice message={message} />
  if (kind && kind !== SALINHAS_POST_KIND) return <SystemMessage message={message} timeZone={timeZone} />
  return <PersonMessage item={item} timeZone={timeZone} onOpenProfile={onOpenProfile} />
}

/** Mensagem de alguém; de quem bloqueei, só depois do "Mostrar" (e aí com o nome, mesmo no meio de um bloco). */
function PersonMessage({ item, timeZone, onOpenProfile }: MessageItemProps) {
  const [revealed, setRevealed] = useState(false)
  const name = useAuthorName(item.message)
  const blocked = useFriendsStore((s) => s.blocked.some((u) => u.id === item.message.author_id))
  if (blocked && !revealed) return <BlockedMessageNotice onReveal={() => setRevealed(true)} />
  return (
    <SwipeToReply message={item.message}>
      <MessageRow message={item.message} showHeader={item.showHeader || blocked} name={name} timeZone={timeZone} onOpenProfile={onOpenProfile} />
    </SwipeToReply>
  )
}

/** Arrastar a mensagem para a esquerda responde, onde eu posso escrever (como no Discord). */
function SwipeToReply({ message, children }: { message: Message; children: ReactNode }) {
  const reply = useMessageRow()?.swipeReply
  return (
    <SwipeAction direction="left" icon="arrow-undo" enabled={Boolean(reply)} onTrigger={() => reply?.(message)} testID={`responder-${message.id}`}>
      {children}
    </SwipeAction>
  )
}

interface MessageRowProps {
  message: Message
  showHeader: boolean
  name: string
  timeZone?: string
  onOpenProfile?: (userId: string) => void
}

/** A linha da mensagem: segurar o dedo abre o menu (como na web no celular); em cima a citação, embaixo as reações. */
function MessageRow({ message, showHeader, name, timeZone, onOpenProfile }: MessageRowProps) {
  const row = useMessageRow()
  const text = useMessageTextInfo()
  const highlighted = row?.highlightedId === message.id
  const author = withServerLook<{ avatar_url?: string | null; avatar_decoration_url?: string | null }>(message.author ?? {}, text?.profiles?.[personIdOf(message) ?? ''])
  const mentioned = Boolean(text?.mentionsMe(message))
  return (
    <Pressable
      onLongPress={row ? () => row.openMenu(message) : undefined}
      delayLongPress={300}
      accessibilityHint={row ? 'Toque duas vezes e segure para ver as ações da mensagem' : undefined}
      style={({ pressed }) => [showHeader && styles.withHeader, mentioned && styles.mentioned, (pressed || highlighted) && styles.highlight]}
    >
      <InteractionLine interaction={message.interaction} onOpenProfile={onOpenProfile} />
      {row ? <ReplyReference message={message} original={message.reply_to ? row.findMessage(message.reply_to.id) : undefined} onJump={row.jumpTo} /> : null}
      <View style={styles.row}>
        <View style={styles.gutter}>
          {showHeader ? (
            <ProfileTap userId={personIdOf(message)} label={name} onOpen={onOpenProfile}>
              <Avatar name={name} uri={author.avatar_url} size={40} decorationUrl={author.avatar_decoration_url} />
            </ProfileTap>
          ) : (
            <ExpiryMark expiresAt={message.expires_at} />
          )}
        </View>
        <View style={styles.body}>
          {showHeader ? <MessageHeader message={message} name={name} timeZone={timeZone} onOpenProfile={onOpenProfile} /> : <PinnedBadge message={message} />}
          <MessageContent message={message} />
          {message.topic ? <TopicCard topic={message.topic} /> : null}
          {row && message.reactions?.length ? (
            <ReactionChips
              messageId={message.id}
              reactions={message.reactions}
              meId={row.meId}
              canReact={row.canReact}
              onToggle={(emoji) => row.toggleReaction(message, emoji)}
              onAdd={() => row.addReaction(message)}
              onOpenProfile={onOpenProfile}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: spacing.md, paddingVertical: 1 },
  withHeader: { marginTop: spacing.md },
  // Em destaque (segurando, menu aberto, respondendo, editando): o fundo do hover do desktop.
  highlight: { backgroundColor: veil(0.04) },
  // Mencionou você (@nick, resposta, @all, cargo): a faixa amarela do desktop.
  mentioned: { borderLeftWidth: 2, borderLeftColor: colors.yellow, backgroundColor: 'rgba(240,178,50,0.1)' },
  gutter: { width: 40, marginRight: spacing.md, alignItems: 'center', paddingTop: 4 },
  body: { flex: 1 }
})
