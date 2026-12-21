import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

/** Aviso em cima (ou no lugar) do campo de envio: tópico fechado pela moderação ou arquivado. */
export function TopicNotice({ lockedOut }: { lockedOut: boolean }) {
  return (
    <View accessibilityRole="alert" style={styles.box}>
      <Ionicons name={lockedOut ? 'lock-closed-outline' : 'archive-outline'} size={18} color={colors.textMuted} />
      <Text style={styles.text}>{lockedOut ? 'A moderação fechou este tópico. Só ela pode escrever aqui ou reabrir.' : 'Este tópico está arquivado. Uma mensagem nova o reabre.'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, margin: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  text: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm }
})
