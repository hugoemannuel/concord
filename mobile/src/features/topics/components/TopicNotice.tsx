import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

/** Aviso em cima (ou no lugar) do campo de envio: tópico fechado pela moderação ou arquivado. */
export function TopicNotice({ lockedOut, isPost }: { lockedOut: boolean; isPost: boolean }) {
  const what = isPost ? 'post' : 'tópico'
  return (
    <View accessibilityRole="alert" style={styles.box}>
      <Ionicons name={lockedOut ? 'lock-closed-outline' : 'archive-outline'} size={18} color={colors.textMuted} />
      <Text style={styles.text}>{lockedOut ? `Este ${what} foi fechado pela moderação. Só ela pode escrever aqui.` : `Este ${what} está arquivado. Uma mensagem nova o reabre.`}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, margin: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  text: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm }
})
