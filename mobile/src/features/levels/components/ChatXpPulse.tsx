import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { useChatXpToastStore } from '../store/chatXpToastStore'

/**
 * Feedback discreto ("+5 XP") acima do compositor quando a mensagem na sala
 * atual rende XP de chat. Decorativo: não bloqueia toque nem desloca o layout.
 */
export function ChatXpPulse({ room }: { room: string }) {
  const entry = useChatXpToastStore((s) => s.byRoom[room])
  if (!entry) return null

  return (
    <View testID="chat-xp-pulse" pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.wrap}>
      <View style={styles.pill}>
        <Ionicons name="flash" size={12} color={colors.textBrand} />
        <Text style={styles.text}>{`+${entry.xp} XP`}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: spacing.sm,
    top: -26,
    zIndex: 10
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: veil(0.18)
  },
  text: {
    color: colors.textBrand,
    fontSize: fontSize.xs,
    fontWeight: '600',
    fontVariant: ['tabular-nums']
  }
})
