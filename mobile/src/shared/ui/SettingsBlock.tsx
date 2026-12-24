import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../theme/tokens'

/** Um bloco de uma tela de configurações: título, explicação e o conteúdo. */
export function SettingsBlock({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  hint: { color: colors.textSecondary, fontSize: fontSize.sm }
})
