import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../theme/tokens'
import { Button } from './Button'

/** Não carregou: o que faltou e o "Tentar de novo". */
export function LoadFailed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.box}>
      <Text style={styles.text}>{text}</Text>
      <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'flex-start', gap: spacing.md },
  text: { color: colors.textMuted, fontSize: fontSize.sm }
})
