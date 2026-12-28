import type { ReactElement } from 'react'
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { usePullRefresh } from '../../hooks/usePullRefresh'
import type { Paged } from '../../lib/paging'
import { Loading, Notice } from './LoadPane'

interface PagedListProps<T> {
  list: Paged<T>
  /** Texto da lista vazia. */
  empty: string
  onRetry: () => void
  onMore: () => void
  renderItem: (item: T) => ReactElement
}

/** O fim da lista: buscando a próxima página ou, se falhou, o "Carregar mais". */
function Footer<T>({ list, onMore }: { list: Paged<T>; onMore: () => void }) {
  if (list.status === 'more') return <Loading />
  if (list.status !== 'more-error') return null
  return (
    <View style={styles.footer}>
      <Text accessibilityRole="alert" style={styles.failed}>
        Não foi possível carregar mais.
      </Text>
      <Button title="Carregar mais" variant="secondary" onPress={onMore} />
    </View>
  )
}

function Empty<T>({ list, empty, onRetry }: Pick<PagedListProps<T>, 'list' | 'empty' | 'onRetry'>) {
  if (list.status === 'loading') return <Loading />
  if (list.status === 'error') return <LoadFailed text="Não foi possível carregar." onRetry={onRetry} />
  return <Notice>{empty}</Notice>
}

/** Lista virtualizada que busca a próxima página ao chegar no fim, com puxar para atualizar. */
export function PagedList<T extends { id: string | number }>({ list, empty, onRetry, onMore, renderItem }: PagedListProps<T>) {
  const pull = usePullRefresh(list.status === 'loading', onRetry)
  return (
    <FlatList
      style={styles.fill}
      contentContainerStyle={styles.content}
      data={list.items}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => renderItem(item)}
      keyboardShouldPersistTaps="handled"
      onEndReached={list.status === 'ready' ? onMore : undefined}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={<Empty list={list} empty={empty} onRetry={onRetry} />}
      ListFooterComponent={<Footer list={list} onMore={onMore} />}
      refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} colors={[colors.brand]} progressBackgroundColor={colors.bgFloating} />}
    />
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.sm, padding: spacing.lg },
  footer: { gap: spacing.sm, alignItems: 'flex-start', paddingVertical: spacing.sm },
  failed: { color: colors.textDanger, fontSize: fontSize.sm }
})
