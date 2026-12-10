import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { formatXpEventWhen } from '../lib/xpEventWhen'
import { multiplierLabel, xpEventName, type XpEvent } from '../lib/xpEvents'
import { XP_EVENT_ICONS } from './xpEventIcons'

/** Faixa discreta quando não há evento valendo: o próximo, com tipo, multiplicador, dia e hora. O nome encolhe; o quando fica inteiro. */
export function XpNextEventBanner({ event, timeZone }: { event: XpEvent; timeZone?: string }) {
  const name = xpEventName(event)
  const multiplier = multiplierLabel(event.percent)
  const when = formatXpEventWhen(event, timeZone)
  return (
    <View accessible accessibilityLabel={`Próximo evento de XP: ${name}, ${multiplier} XP, ${when}`} style={styles.banner}>
      <Ionicons name={XP_EVENT_ICONS[event.kind]} size={12} color={colors.textSecondary} />
      <Text numberOfLines={1} style={styles.name}>
        Próximo: <Text style={styles.strong}>{name}</Text> {multiplier}
      </Text>
      <Text style={styles.when}>· {when}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.bgSecondary
  },
  name: {
    flexShrink: 1,
    minWidth: 0,
    color: colors.textSecondary,
    fontSize: fontSize.xs
  },
  strong: { color: colors.textStrong, fontWeight: '600' },
  when: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontVariant: ['tabular-nums']
  }
})
