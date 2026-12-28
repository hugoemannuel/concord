import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'

/** Caixa de sugestões em cima do campo. Se o teclado deixar pouco espaço, ela encolhe e a lista rola por dentro. */
export function SuggestionBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView accessibilityRole="list" accessibilityLabel={label} keyboardShouldPersistTaps="handled" style={styles.box}>
      {children}
    </ScrollView>
  )
}

export function SuggestionRow({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  box: { maxHeight: 264, flexGrow: 0, flexShrink: 1, marginBottom: spacing.xs, padding: 4, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  pressed: { backgroundColor: colors.bgAccent }
})
