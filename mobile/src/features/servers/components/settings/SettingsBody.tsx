import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'

/** O corpo de uma seção das configurações: rola inteiro, ou deixa rolar a lista que a seção já tem (`ownList`). */
export function SettingsBody({ ownList, children }: { ownList: boolean; children: ReactNode }) {
  if (ownList) return <View style={styles.fill}>{children}</View>
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg }
})
