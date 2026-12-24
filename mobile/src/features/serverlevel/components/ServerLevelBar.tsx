import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { formatXP, serverLevelPercent, type ServerLevelProgress } from '../lib/serverLevel'

/** "Nível N", a barra e o XP dentro do nível. */
export function ServerLevelBar({ progress }: { progress: ServerLevelProgress }) {
  const percent = serverLevelPercent(progress)
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Nível ${progress.level}. Progresso para o nível ${progress.level + 1}`} accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.box}>
      <View style={styles.row}>
        <Text style={styles.level}>Nível {progress.level}</Text>
        <Text numberOfLines={1} style={styles.xp}>
          {formatXP(progress.xp_into_level)}/{formatXP(progress.xp_for_next)} XP
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  level: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '700' },
  xp: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.bgAccent },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.brand }
})
