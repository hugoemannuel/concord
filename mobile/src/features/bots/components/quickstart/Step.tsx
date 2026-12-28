import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'

/** Um passo numerado do começo rápido. */
export function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.header}>
        <Text style={styles.number}>{n}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  step: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: { minWidth: 24, paddingHorizontal: spacing.xs, lineHeight: 24, textAlign: 'center', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.brand, color: colors.white, fontSize: fontSize.xs, fontWeight: '700' },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
