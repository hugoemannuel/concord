import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { GUEST_COPY } from '../lib/guestCopy'

/** Selo "Visitante" ao lado do nome de quem entrou por um link de visitante. */
export function GuestBadge() {
  return <Text style={styles.badge}>{GUEST_COPY.badge}</Text>
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.textWarning, color: colors.textWarning, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' }
})
