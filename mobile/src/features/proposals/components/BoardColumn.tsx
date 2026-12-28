import { FlatList, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { PullRefresh } from '../../../shared/ui/PullRefresh'
import type { ProposalBoardState } from '../hooks/useProposalBoard'
import type { BoardColumnView } from '../lib/boardView'
import { useProposalStore } from '../store/proposalStore'
import { ArchiveColumnAction } from './ArchiveColumnAction'
import { ProposalCard, type CardViewer } from './ProposalCard'

interface BoardColumnProps {
  column: BoardColumnView
  /** O que a pessoa buscou (muda o aviso da coluna vazia). */
  query: string
  viewer: CardViewer
  board: ProposalBoardState
  onOpen: (id: string) => void
}

const refresh = () => useProposalStore.getState().fetchProposals()

/** Uma coluna do quadro: a explicação dela e os cards, que rolam sozinhos. */
export function BoardColumn({ column, query, viewer, board, onOpen }: BoardColumnProps) {
  const pull = usePullToRefresh(refresh)
  return (
    <FlatList
      data={column.cards}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <ProposalCard proposal={item} viewer={viewer} busy={board.busyId === item.id} actions={board.actions(item.id)} onOpen={() => onOpen(item.id)} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.hint}>{column.hint}</Text>
          <ArchiveColumnAction status={column.status} />
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>{query ? `Nada encontrado para “${query}”.` : 'Nenhuma proposta aqui.'}</Text>}
      refreshControl={<PullRefresh {...pull} />}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
    />
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  empty: { paddingVertical: spacing.xxl, color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
