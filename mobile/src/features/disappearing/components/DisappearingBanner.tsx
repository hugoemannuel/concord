import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { bannerText, type DisappearingSeconds } from '../lib/disappearing'

/** Faixa acima do campo de mensagem quando a sala tem o modo temporário ligado. */
export function DisappearingBanner({ seconds }: { seconds: DisappearingSeconds | null }) {
  if (seconds === null) return null
  return (
    <View style={styles.row}>
      <Ionicons name="time-outline" size={16} color={colors.textMuted} />
      <Text style={styles.text}>{bannerText(seconds)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingTop: spacing.xs },
  text: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm }
})
