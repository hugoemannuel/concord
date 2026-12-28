import type { ReactElement, ReactNode } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { colors, MAX_CONTENT_WIDTH, spacing } from '../../../../shared/theme/tokens'
import { usePullRefresh } from '../../hooks/usePullRefresh'

interface ListPaneProps<T> {
  items: readonly T[]
  keyOf: (item: T, index: number) => string
  renderItem: (item: T) => ReactElement
  /** O que vem antes da lista e rola com ela. */
  header?: ReactNode
  /** No lugar da lista vazia: carregando, falhou ou nada. */
  empty: ReactElement
  busy: boolean
  onReload: () => void
}

/** Lista virtualizada que chega inteira de uma vez (sem páginas), com puxar para atualizar. */
export function ListPane<T>({ items, keyOf, renderItem, header, empty, busy, onReload }: ListPaneProps<T>) {
  const pull = usePullRefresh(busy, onReload)
  return (
    <FlatList
      style={styles.fill}
      contentContainerStyle={styles.content}
      data={items}
      keyExtractor={keyOf}
      renderItem={({ item }) => renderItem(item)}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header ? <View style={styles.header}>{header}</View> : undefined}
      ListEmptyComponent={empty}
      refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} colors={[colors.brand]} progressBackgroundColor={colors.bgFloating} />}
    />
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.sm, padding: spacing.lg },
  header: { gap: spacing.lg, paddingBottom: spacing.sm }
})
