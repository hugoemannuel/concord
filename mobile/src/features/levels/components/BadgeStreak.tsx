import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing, veil } from '../../../shared/theme/tokens'
import type { BadgeStreak as Streak } from '../api/badges'
import { streakLines } from '../lib/streak'

/** Sequência atual no detalhe do badge Sequência: dias seguidos e, no próprio perfil, o recorde e o aviso de hoje. */
export function BadgeStreak({ streak, self }: { streak: Streak | undefined; self: boolean }) {
  const lines = streakLines(streak, self)
  if (!lines) return null
  const alive = (streak?.current ?? 0) > 0
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Ionicons name="flame" size={24} color={alive ? colors.textWarning : colors.textFaint} />
        <View style={styles.texts}>
          <Text style={styles.main}>{lines.main}</Text>
          {lines.record ? <Text style={styles.record}>{lines.record}</Text> : null}
        </View>
      </View>
      {lines.warning ? (
        <Text accessibilityLiveRegion="polite" style={styles.warning}>
          {lines.warning}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, paddingBottom: spacing.lg, marginBottom: spacing.lg, borderBottomWidth: 1, borderBottomColor: veil(0.1) },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1 },
  main: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  record: { color: colors.textMuted, fontSize: fontSize.xs },
  warning: { color: colors.textWarning, fontSize: fontSize.xs, fontWeight: '600' }
})
