import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'

export function StepTitle({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  )
}

/** Uma parte do formulário, com título. */
export function Part({ title, onLayout, children }: { title: string; onLayout?: (e: LayoutChangeEvent) => void; children: ReactNode }) {
  return (
    <View onLayout={onLayout} style={styles.part}>
      <StepTitle>{title}</StepTitle>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  part: { gap: spacing.md }
})
