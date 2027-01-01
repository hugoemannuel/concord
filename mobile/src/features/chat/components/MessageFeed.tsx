import { memo, useCallback, useMemo, useRef, type ReactElement, type RefObject } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, View, type ListRenderItemInfo } from 'react-native'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { colors, spacing } from '../../../shared/theme/tokens'
import type { Message } from '../api/messages'
import { useDragClosesKeyboard } from '../hooks/useDragClosesKeyboard'
import { useJumpToPresent } from '../hooks/useJumpToPresent'
import { AT_END_PX } from '../lib/jumpToPresent'
import { groupMessages, reuseGroups, type GroupedMessage } from '../lib/messageGroups'
import { JumpToPresentButton } from './JumpToPresentButton'
import { MessageItem } from './MessageItem'

/** O trecho do histórico na tela e como andar nele (useRoomMessages). */
export interface FeedWindow {
  hasMore: boolean
  onLoadMore: () => void
  /** Vendo um trecho antigo: há mais novas no servidor, buscadas ao descer. */
  detached?: boolean
  missed?: number
  onLoadNewer?: () => void
  onReturnToPresent?: () => void
  /** Guarda se a pessoa está no fim da lista. */
  atEnd?: RefObject<boolean>
}

interface MessageFeedProps extends FeedWindow {
  messages: Message[]
  meId?: string
  onOpenProfile?: (userId: string) => void
  /** O que só eu vejo no fim da conversa (respostas do Maestro e dos bots). */
  tail?: ReactElement
  listRef?: RefObject<FlatList<GroupedMessage> | null>
}

const Row = memo(MessageItem)
const keyOf = (item: GroupedMessage): string => item.message.id
const noop = (): void => {}

/** Os itens da lista; os que não mudaram são os mesmos objetos de antes. */
function useGroups(messages: Message[]): GroupedMessage[] {
  const last = useRef<GroupedMessage[]>([])
  return useMemo(() => (last.current = reuseGroups(last.current, groupMessages(messages))), [messages])
}

/**
 * A lista do chat, invertida (a mais nova embaixo). Quem está no fim acompanha as novas; quem rolou para cima continua
 * vendo as mesmas mensagens, chegue o que chegar, e volta pelo botão.
 */
export function MessageFeed({ messages, meId, onOpenProfile, tail, listRef, ...window }: MessageFeedProps) {
  const { hasMore, onLoadMore, detached = false, missed = 0, onLoadNewer, onReturnToPresent = noop, atEnd } = window
  const ownRef = useRef<FlatList<GroupedMessage>>(null)
  const ownAtEnd = useRef(true)
  const list = listRef ?? ownRef
  const groups = useGroups(messages)
  const jump = useJumpToPresent({ messages, meId, listRef: list, atEnd: atEnd ?? ownAtEnd, detached, missed, onReturn: onReturnToPresent })
  const dragging = useDragClosesKeyboard(jump.onScroll)
  const openProfile = useStableCallback((userId: string) => onOpenProfile?.(userId))
  const renderItem = useCallback(({ item }: ListRenderItemInfo<GroupedMessage>) => <Row item={item} onOpenProfile={openProfile} />, [openProfile])
  const loadMore = useStableCallback(onLoadMore)
  const loadNewer = useStableCallback(() => onLoadNewer?.())
  // Mensagem ainda não medida: chega perto pela média e tenta de novo.
  const retryScroll = useStableCallback(({ index, averageItemLength }: { index: number; averageItemLength: number }) => {
    list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
    setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false }), 120)
  })
  // No passado a lista não gruda no fim: grudar pediria uma página atrás da outra.
  const keepPosition = useMemo(() => ({ minIndexForVisible: 0, autoscrollToTopThreshold: detached ? undefined : AT_END_PX }), [detached])

  return (
    <View style={styles.fill}>
      <FlatList
        ref={list}
        testID="mensagens"
        inverted
        data={groups}
        keyExtractor={keyOf}
        renderItem={renderItem}
        maintainVisibleContentPosition={keepPosition}
        {...dragging}
        onContentSizeChange={jump.onContentSizeChange}
        scrollEventThrottle={32}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={1}
        onStartReached={detached ? loadNewer : undefined}
        onStartReachedThreshold={1}
        initialNumToRender={16}
        maxToRenderPerBatch={12}
        windowSize={15}
        ListHeaderComponent={tail}
        ListFooterComponent={hasMore ? <LoadingOlder /> : undefined}
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={retryScroll}
        style={styles.fill}
      />
      <JumpToPresentButton visible={jump.visible} newCount={jump.newCount} onPress={jump.returnToPresent} />
    </View>
  )
}

/** Em cima da mais antiga, enquanto há mais para buscar. */
function LoadingOlder() {
  return <ActivityIndicator color={colors.textMuted} style={styles.loading} />
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  loading: { paddingVertical: spacing.lg }
})
