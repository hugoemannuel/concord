import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { PullRefresh } from '../../../shared/ui/PullRefresh'
import { unarchiveWithToast } from '../store/archiveActions'
import { useArchivedProposalStore } from '../store/archivedProposalStore'
import { useProposalStore } from '../store/proposalStore'
import { ArchivedProposalCard } from './ArchivedProposalCard'
import { SearchField } from './SearchField'

const store = () => useArchivedProposalStore.getState()
const refresh = () => store().fetch(store().text)

/** Carregando, erro ou lista vazia das arquivadas. */
function ArchivedStatus() {
  const { error, loaded, query } = useArchivedProposalStore()
  if (error) return <LoadFailed text="Não foi possível carregar as arquivadas." onRetry={() => void refresh()} />
  if (!loaded) return <ActivityIndicator accessibilityLabel="Carregando" color={colors.brand} style={styles.status} />
  return <Text style={[styles.empty, styles.status]}>{query ? `Nada encontrado para “${query}”.` : 'Nenhuma proposta arquivada ainda.'}</Text>
}

/** Fim da lista: carregando a próxima página, ou o aviso de que ela não veio. */
function ArchivedMore() {
  const loadingMore = useArchivedProposalStore((s) => s.loadingMore)
  const moreFailed = useArchivedProposalStore((s) => s.moreFailed)
  if (loadingMore) return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
  return moreFailed ? <LoadFailed text="Não foi possível carregar as arquivadas." onRetry={() => void store().loadMore()} /> : null
}

/** Lista de propostas arquivadas: qualquer pessoa lê; o time tech desarquiva. */
export function ArchivedTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { items, loaded, stale, text, moreFailed } = useArchivedProposalStore()
  const isTech = useProposalStore((s) => s.isTech)
  const [busyId, setBusyId] = useState<string | null>(null)
  const pull = usePullToRefresh(refresh)

  // Abre já carregando; arquivar/desarquivar em outro aparelho relê.
  useEffect(() => {
    void store().ensureFresh()
  }, [loaded, stale])

  const unarchive = async (id: string): Promise<void> => {
    setBusyId(id)
    await unarchiveWithToast(id)
    setBusyId(null)
  }

  return (
    <View style={styles.fill}>
      <SearchField label="Buscar nas arquivadas" value={text} onChange={store().setText} />
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <ArchivedProposalCard proposal={item} canUnarchive={isTech} busy={busyId === item.id} onOpen={() => onOpen(item.id)} onUnarchive={() => void unarchive(item.id)} />}
        ListEmptyComponent={<ArchivedStatus />}
        ListFooterComponent={<ArchivedMore />}
        onEndReached={moreFailed ? undefined : () => void store().loadMore()}
        onEndReachedThreshold={0.5}
        refreshControl={<PullRefresh {...pull} />}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: spacing.md },
  list: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  status: { paddingVertical: spacing.xxl },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
