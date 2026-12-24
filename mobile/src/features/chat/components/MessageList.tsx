import type { RefObject } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import type { Message } from '../api/messages'
import type { LoadStatus } from '../hooks/useRoomMessages'
import { groupMessages, type GroupedMessage } from '../lib/messageGroups'
import { BotReplies } from '../../botMessages/components/BotReplies'
import { useTailScroll } from '../../botMessages/hooks/useTailScroll'
import { MusicEphemeralList } from '../../music/components/MusicEphemeralList'
import { MessageItem } from './MessageItem'

interface MessageListProps {
  /** Da mais nova para a mais antiga. */
  messages: Message[]
  status: LoadStatus
  hasMore: boolean
  onLoadMore: () => void
  onRetry: () => void
  onOpenProfile?: (userId: string) => void
  /** Sala: no fim da lista ficam as respostas do Maestro e dos bots que só eu vejo. Fora do chat não há. */
  tail?: { room: string; serverId: string | null }
  /** Para levar a lista até uma mensagem (tocar na citação de uma resposta). */
  listRef?: RefObject<FlatList<GroupedMessage> | null>
}

/** Histórico do canal: lista invertida (a mais nova embaixo), pagina ao rolar para cima. */
export function MessageList({ messages, status, hasMore, onLoadMore, onRetry, onOpenProfile, tail, listRef }: MessageListProps) {
  useTailScroll(tail?.room, listRef)
  // Os estados vazios ficam fora da FlatList: dentro de uma lista invertida eles saem de cabeça para baixo.
  if (status === 'loading' && messages.length === 0) return <Centered text="Carregando mensagens…" />
  if (status === 'error' && messages.length === 0) {
    return (
      <View style={styles.centered}>
        <Banner message="Não foi possível carregar as mensagens." />
        <Button title="Tentar de novo" onPress={onRetry} variant="secondary" />
      </View>
    )
  }
  const ephemeral = tail ? <TailReplies room={tail.room} serverId={tail.serverId} /> : null
  if (messages.length === 0) {
    return (
      <View style={styles.list}>
        <Centered text="Ainda não há mensagens aqui." />
        {ephemeral}
      </View>
    )
  }

  return (
    <FlatList
      ref={listRef}
      inverted
      data={groupMessages(messages)}
      keyExtractor={(item) => item.message.id}
      renderItem={({ item }) => <MessageItem item={item} onOpenProfile={onOpenProfile} />}
      onEndReached={hasMore ? onLoadMore : undefined}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={ephemeral ?? undefined}
      keyboardShouldPersistTaps="handled"
      // Mensagem ainda não medida: chega perto pela média e tenta de novo.
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        listRef?.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
        setTimeout(() => listRef?.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }), 120)
      }}
      style={styles.list}
    />
  )
}

/** O que só eu vejo no fim da conversa: a resposta do Maestro, a dos bots e os comandos que esperam. */
function TailReplies({ room, serverId }: { room: string; serverId: string | null }) {
  return (
    <>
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
  list: { flex: 1, backgroundColor: colors.bgPrimary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: colors.bgPrimary },
  text: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' }
})
