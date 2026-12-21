import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { voiceCapacity } from '../lib/voiceCapacity'

/** Lotação do canal de voz com limite: "3/5", ou "Cheio 5/5" (o texto diz, não só a cor). */
export function VoiceCapacityBadge({ people, limit }: { people: number; limit?: number }) {
  if (!limit) return null
  const { label, full } = voiceCapacity(people, limit)
  return <Text style={[styles.badge, full && styles.full]}>{full ? `Cheio ${label}` : label}</Text>
}

const styles = StyleSheet.create({
  badge: {
    color: colors.textMuted,
    backgroundColor: colors.bgAccent,
    fontSize: fontSize.xs,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.md,
    overflow: 'hidden'
  },
  full: { color: colors.textStrong }
})
