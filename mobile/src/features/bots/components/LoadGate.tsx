import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { Loaded } from '../hooks/useLoad'

interface LoadGateProps<T> {
  state: Pick<Loaded<T>, 'data' | 'failed' | 'reload'>
  failedText: string
  children: (data: T) => ReactNode
}

/** Carregando, falhou (com "Tentar de novo") ou o conteúdo. */
export function LoadGate<T>({ state, failedText, children }: LoadGateProps<T>) {
  if (state.data !== null) return <>{children(state.data)}</>
  if (!state.failed) return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
  return (
    <View style={styles.failed}>
      <Text accessibilityRole="alert" style={styles.text}>
        {failedText}
      </Text>
      <Button title="Tentar de novo" variant="secondary" onPress={state.reload} />
    </View>
  )
}

const styles = StyleSheet.create({ failed: { gap: spacing.md }, text: { color: colors.textMuted, fontSize: fontSize.sm } })
