import type { ReactNode } from 'react'
import { RefreshControl, ScrollView, StyleSheet } from 'react-native'
import { colors, MAX_CONTENT_WIDTH, spacing } from '../../../../shared/theme/tokens'
import { usePullRefresh } from '../../hooks/usePullRefresh'

/** O corpo de uma tela que rola inteira, com puxar para atualizar. */
export function ScrollPane({ busy, onReload, children }: { busy: boolean; onReload: () => void; children: ReactNode }) {
  const pull = usePullRefresh(busy, onReload)
  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} colors={[colors.brand]} progressBackgroundColor={colors.bgFloating} />}
    >
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.lg, padding: spacing.lg }
})
