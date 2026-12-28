import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

/** Selo vermelho de quem está transmitindo a tela, igual ao da lista do desktop. */
export function LiveTag() {
  return (
    <Text accessibilityLabel="ao vivo" style={styles.tag}>
      LIVE
    </Text>
  )
}

const styles = StyleSheet.create({
  tag: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.redStrong, overflow: 'hidden' }
})
