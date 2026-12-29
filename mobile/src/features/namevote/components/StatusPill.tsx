import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

/** Aberta (ponto verde) ou encerrada, com o texto ao lado. */
export function StatusPill({ closed, text }: { closed: boolean; text: string }) {
  return (
    <View style={styles.pill}>
      <View style={[styles.dot, closed && styles.off]} />
      <Text style={styles.text}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.bgAccent },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
  off: { backgroundColor: colors.interactiveMuted },
  text: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.xs, fontWeight: '600' }
})
