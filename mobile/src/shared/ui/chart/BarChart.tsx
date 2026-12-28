import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { nearestIndex, niceMax } from '../../lib/chart/geometry'
import { numberLabel } from '../../lib/numberLabel'
import { colors, fontSize } from '../../theme/tokens'
import { ChartFrame, VIZ } from './ChartFrame'

export interface Bar {
  label: string
  /** null: sem valor para mostrar (o texto é `emptyLabel`). */
  value: number | null
}

interface BarChartProps {
  title: string
  /** Vem depois do valor da barra tocada. */
  unit: string
  bars: Bar[]
  /** O que dizer de uma barra sem valor. */
  emptyLabel: string
  /** Mostra o rótulo a cada tantas barras (no celular não cabem todos). */
  labelEvery: number
}

function captionOf(bar: Bar | undefined, props: BarChartProps, max: number): string {
  if (!bar) return `até ${numberLabel(max)}`
  return `${bar.label}: ${bar.value === null ? props.emptyLabel : `${numberLabel(bar.value)} ${props.unit}`}`
}

/** Barras de uma medida só. Tocar mostra o valor no título. */
export function BarChart(props: BarChartProps) {
  const { title, bars, labelEvery } = props
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState(-1)
  const max = niceMax(bars.map((b) => b.value))
  const pick = (x: number): void => {
    const half = width / bars.length / 2
    setPicked(nearestIndex(x - half, width - 2 * half, bars.length))
  }
  return (
    <ChartFrame title={title} caption={captionOf(bars[picked], props, max)}>
      <Pressable accessible accessibilityRole="image" accessibilityLabel={title} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={(e) => pick(e.nativeEvent.locationX)}>
        <View style={styles.bars} pointerEvents="none">
          {bars.map((bar, i) => (
            <View key={bar.label} style={[styles.slot, i === picked && styles.picked]}>
              <View style={[styles.bar, { height: `${((bar.value ?? 0) / max) * 100}%` }]} />
            </View>
          ))}
        </View>
      </Pressable>
      <View style={styles.labels} importantForAccessibility="no-hide-descendants">
        {bars.filter((_, i) => i % labelEvery === 0).map((bar) => (
          <Text key={bar.label} maxFontSizeMultiplier={1.3} style={styles.label}>
            {bar.label}
          </Text>
        ))}
      </View>
    </ChartFrame>
  )
}

const styles = StyleSheet.create({
  bars: { height: 120, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.borderNormal },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 1 },
  picked: { backgroundColor: colors.bgAccent },
  bar: { borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: VIZ[1] },
  labels: { flexDirection: 'row' },
  label: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs }
})
