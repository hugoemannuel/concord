import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import type { BreakdownPct } from '../../api/apmTypes'
import { SPAN_COLOR } from '../../lib/spanColor'

const LAYERS: { key: keyof BreakdownPct; label: string }[] = [
  { key: 'app', label: 'Código' },
  { key: 'db', label: 'Banco' },
  { key: 'other', label: 'Serviços de fora' }
]

/** Para onde vai o tempo de um pedido, em 100%. */
export function LayerBar({ breakdown }: { breakdown: BreakdownPct }) {
  return (
    <View style={styles.box}>
      <View importantForAccessibility="no-hide-descendants" style={styles.bar}>
        {LAYERS.map((l) => (
          <View key={l.key} style={{ flex: Math.max(0, breakdown[l.key]), backgroundColor: SPAN_COLOR[l.key] }} />
        ))}
      </View>
      <View style={styles.legend}>
        {LAYERS.map((l) => (
          <View key={l.key} style={styles.item}>
            <View style={[styles.dot, { backgroundColor: SPAN_COLOR[l.key] }]} />
            <Text style={styles.text}>
              {l.label} {breakdown[l.key]}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  bar: { flexDirection: 'row', height: 12, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.bgAccent },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { color: colors.textSecondary, fontSize: fontSize.sm }
})
