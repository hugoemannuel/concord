import { StyleSheet, Text } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'

/** Selo vermelho de quem está transmitindo. */
export function LiveBadge() {
  return (
    <Text accessibilityLabel="Ao vivo" style={styles.badge}>
      LIVE
    </Text>
  )
}

const styles = StyleSheet.create({
  badge: { overflow: 'hidden', paddingHorizontal: 5, borderRadius: 4, backgroundColor: colors.redStrong, color: colors.white, fontSize: 11, lineHeight: 16, fontWeight: '800', letterSpacing: 0.4 }
})
