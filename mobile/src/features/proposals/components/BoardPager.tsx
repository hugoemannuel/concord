import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { spacing } from '../../../shared/theme/tokens'
import { SideScroll } from '../../../shared/ui/SideScroll'
import { useAuthStore } from '../../auth/store/authStore'
import type { ProposalBoardState } from '../hooks/useProposalBoard'
import { columnsPerPage, settledIndex, type BoardColumnView } from '../lib/boardView'
import { useProposalStore } from '../store/proposalStore'
import { BoardColumn } from './BoardColumn'
import { ColumnTabs } from './ColumnTabs'

interface BoardPagerProps {
  columns: BoardColumnView[]
  query: string
  board: ProposalBoardState
  onOpen: (id: string) => void
}

/** O quadro no celular: uma coluna por tela (duas ou mais no tablet); trocar é arrastar para o lado ou tocar na aba. */
export function BoardPager({ columns, query, board, onOpen }: BoardPagerProps) {
  const { width } = useWindowDimensions()
  const perPage = columnsPerPage(width, columns.length)
  const columnWidth = width / perPage
  const list = useRef<FlatList<BoardColumnView>>(null)
  const [index, setIndex] = useState(0)
  const active = columns[Math.min(index, columns.length - 1)].status
  const meId = useAuthStore((s) => s.user?.id ?? null)
  const isTech = useProposalStore((s) => s.isTech)
  const now = useNow()

  const goTo = useCallback((i: number) => {
    setIndex(i)
    list.current?.scrollToIndex({ index: i, animated: true })
  }, [])

  // "Ver recusadas" põe a coluna no fim do quadro, fora da tela: vai até ela.
  const total = columns.length
  const before = useRef(total)
  useEffect(() => {
    if (total > before.current) goTo(total - 1)
    before.current = total
  }, [total, goTo])

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { x } = e.nativeEvent.contentOffset
    setIndex((current) => settledIndex(current, x, columnWidth, perPage))
  }

  return (
    <View style={styles.fill}>
      <ColumnTabs columns={columns} active={active} onSelect={goTo} />
      <FlatList
        ref={list}
        horizontal
        renderScrollComponent={(props) => <SideScroll {...props} />}
        data={columns}
        keyExtractor={(c) => c.status}
        renderItem={({ item }) => (
          <View style={{ width: columnWidth }}>
            <BoardColumn column={item} query={query} viewer={{ meId, isTech, now }} board={board} onOpen={onOpen} />
          </View>
        )}
        getItemLayout={(_, i) => ({ length: columnWidth, offset: columnWidth * i, index: i })}
        snapToInterval={columnWidth}
        decelerationRate="fast"
        disableIntervalMomentum
        initialNumToRender={2}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onMomentumScrollEnd={settle}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: spacing.md }
})
