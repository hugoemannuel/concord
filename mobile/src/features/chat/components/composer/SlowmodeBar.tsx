import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'

/** Faixa do modo lento acima do campo. Sem aviso para o leitor de tela: a contagem muda a cada segundo. */
export function SlowmodeBar({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <View style={styles.bar}>
      <Ionicons name="time-outline" size={14} color={colors.textMuted} />
      <Text style={styles.text}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  text: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] }
})
