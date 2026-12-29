import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { nearestIndex } from '../../../../shared/lib/chart/geometry'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { VIZ } from '../../../../shared/ui/chart/ChartFrame'
import { ChipsField } from '../../../team/components/kit/Fields'
import type { HistogramBar } from '../../api/apmTypes'
import { formatCount, formatSegmentRange } from '../../lib/apmFormat'
import { boundsForSelection, countInSelection, selectionForPreset, toggleBarSelection, type IndexSelection, type RangePreset } from '../../lib/histogramRange'

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'fastest', label: 'Mais rápidos' },
  { value: 'slowest', label: 'Mais lentos' }
]

interface DistributionChartProps {
  bars: HistogramBar[]
  /** O que cada barra conta ("pedidos", "desenhos"). */
  unit: string
  selection: IndexSelection
  onChange: (next: IndexSelection) => void
}

const same = (a: IndexSelection, b: IndexSelection): boolean => a.start === b.start && a.end === b.end

/** As barras e as pontas do eixo. O toque vale na altura toda: uma barra só é estreita demais para o dedo. */
function Bars({ bars, selection, onPick }: { bars: HistogramBar[]; selection: IndexSelection; onPick: (index: number) => void }) {
  const [width, setWidth] = useState(0)
  const max = Math.max(1, ...bars.map((b) => b.count))
  const half = width / bars.length / 2
  const picked = (i: number): boolean => i >= selection.start && i <= selection.end
  return (
    <>
      <Pressable importantForAccessibility="no-hide-descendants" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={(e) => onPick(nearestIndex(e.nativeEvent.locationX - half, width - 2 * half, bars.length))}>
        <View style={styles.bars} pointerEvents="none">
          {bars.map((bar, i) => (
            <View key={bar.label} style={styles.slot}>
              {/* Faixa com um pedido só ainda aparece. */}
              <View style={[styles.bar, { height: bar.count > 0 ? `${Math.max(3, (bar.count / max) * 100)}%` : 0, opacity: picked(i) ? 1 : 0.35 }]} />
            </View>
          ))}
        </View>
      </Pressable>
      <View style={styles.edges} importantForAccessibility="no-hide-descendants">
        <Text style={styles.edge}>{formatSegmentRange(bars[0].min_ms, bars[0].max_ms)}</Text>
        <Text style={styles.edge}>{formatSegmentRange(bars[bars.length - 1].min_ms, bars[bars.length - 1].max_ms)}</Text>
      </View>
    </>
  )
}

/** Quantos levaram quanto tempo. Tocar nas barras escolhe uma faixa. */
export function DistributionChart({ bars, unit, selection, onChange }: DistributionChartProps) {
  if (bars.length === 0) return null
  const bounds = boundsForSelection(bars, selection)
  const preset = PRESETS.find((p) => same(selectionForPreset(bars, p.value), selection))
  return (
    <View style={styles.box}>
      <Text accessibilityLiveRegion="polite" style={styles.count}>
        <Text style={styles.strong}>{formatCount(countInSelection(bars, selection))}</Text> {unit} de {formatSegmentRange(bounds.minMs, bounds.maxMs)}
      </Text>
      <Bars bars={bars} selection={selection} onPick={(i) => onChange(toggleBarSelection(selection, i, bars.length - 1))} />
      <ChipsField legend="Faixa de tempo" options={PRESETS} selected={preset ? [preset.value] : []} onToggle={(p) => onChange(selectionForPreset(bars, p))} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  count: { color: colors.textSecondary, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontWeight: '700' },
  bars: { height: 120, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.borderNormal },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 1 },
  bar: { borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: VIZ[1] },
  edges: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  edge: { color: colors.textMuted, fontSize: fontSize.xs, flexShrink: 1 }
})
