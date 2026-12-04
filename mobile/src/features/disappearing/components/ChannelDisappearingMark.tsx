import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { bannerText, shortLabel, type DisappearingSeconds } from '../lib/disappearing'

/** Relógio só de leitura no cabeçalho do canal: o prazo curto (quem muda é o Editar canal). */
export function ChannelDisappearingMark({ seconds }: { seconds: DisappearingSeconds | null }) {
  if (seconds === null) return null
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={bannerText(seconds)} style={styles.mark}>
      <Ionicons name="time-outline" size={16} color={colors.textBrand} />
      <Text style={styles.text}>{shortLabel(seconds)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.xs },
  text: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '600' }
})
