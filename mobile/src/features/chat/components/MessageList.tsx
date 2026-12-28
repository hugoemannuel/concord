import type { RefObject } from 'react'
import { StyleSheet, Text, View, type FlatList } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { BotReplies } from '../../botMessages/components/BotReplies'
import { useTailScroll } from '../../botMessages/hooks/useTailScroll'
import { MusicEphemeralList } from '../../music/components/MusicEphemeralList'
import type { Message } from '../api/messages'
import type { GroupedMessage } from '../lib/messageGroups'
import type { LoadStatus } from '../lib/roomWindow'
import { MessageFeed, type FeedWindow } from './MessageFeed'
import { PendingMessages } from './PendingMessages'

interface MessageListProps extends FeedWindow {
  /** Da mais nova para a mais antiga. */
  messages: Message[]
  status: LoadStatus
  meId?: string
  onRetry: () => void
  onOpenProfile?: (userId: string) => void
  /** Sala: no fim da lista ficam as respostas do Maestro e dos bots que só eu vejo. Fora do chat não há. */
  tail?: { room: string; serverId: string | null }
  /** Para levar a lista até uma mensagem (tocar na citação de uma resposta). */
  listRef?: RefObject<FlatList<GroupedMessage> | null>
}

/** Histórico do canal ou da conversa: carregando, erro, vazio ou a lista. */
export function MessageList({ messages, status, onRetry, tail, ...feed }: MessageListProps) {
  useTailScroll(tail?.room, feed.listRef)
  const ephemeral = tail ? <TailReplies room={tail.room} serverId={tail.serverId} /> : undefined
  if (messages.length > 0) return <MessageFeed messages={messages} tail={ephemeral} {...feed} />
  // Os estados vazios ficam fora da FlatList: dentro de uma lista invertida eles saem de cabeça para baixo.
  if (status === 'loading') return <Centered text="Carregando mensagens…" />
  if (status === 'error') return <Failed onRetry={onRetry} />
  return (
    <View style={styles.list}>
      <Centered text="Ainda não há mensagens aqui." />
      {ephemeral}
    </View>
  )
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.centered}>
      <Banner message="Não foi possível carregar as mensagens." />
      <Button title="Tentar de novo" onPress={onRetry} variant="secondary" />
    </View>
  )
}

/** O que só eu vejo no fim da conversa: o que estou enviando, a resposta do Maestro, a dos bots e os comandos que esperam. */
function TailReplies({ room, serverId }: { room: string; serverId: string | null }) {
  return (
    <>
      <PendingMessages room={room} />
      <MusicEphemeralList room={room} serverId={serverId} />
      <BotReplies room={room} />
    </>
  )
}

function Centered({ text }: { text: string }) {
  return (
    <View style={styles.centered}>
      <Text style={styles.text}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  text: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' }
})
