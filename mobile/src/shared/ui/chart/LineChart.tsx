import { Canvas, DashPathEffect, Line, Path, vec } from '@shopify/react-native-skia'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { chartPath, nearestIndex, niceMax } from '../../lib/chart/geometry'
import { numberLabel } from '../../lib/numberLabel'
import { colors, fontSize, spacing } from '../../theme/tokens'
import { ChartFrame, VIZ } from './ChartFrame'

export interface ChartSeries {
  label: string
  values: (number | null)[]
  /** 1 ou 2: a cor da série. */
  slot: 1 | 2
  /** Linha tracejada: separa duas séries sem depender da cor. */
  dashed?: boolean
}

interface LineChartProps {
  title: string
  unit: string
  times: string[]
  /** Como o ponto tocado aparece (dia, hora…). */
  pointLabel: (time: string) => string
  series: ChartSeries[]
}

const HEIGHT = 140

function Legend({ series, index, unit }: { series: ChartSeries[]; index: number; unit: string }) {
  return (
    <View style={styles.legend}>
      {series.map((s) => (
        <View key={s.label} style={styles.item}>
          <View style={[styles.mark, { borderColor: VIZ[s.slot], borderStyle: s.dashed ? 'dashed' : 'solid' }]} />
          <Text style={styles.label}>
            {s.label}
            {index >= 0 ? <Text style={styles.value}>{` ${numberLabel(s.values[index])} ${unit}`.trimEnd()}</Text> : null}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** Linhas no tempo, um eixo só. Tocar mostra os valores do ponto na legenda. */
export function LineChart({ title, unit, times, pointLabel, series }: LineChartProps) {
  const [width, setWidth] = useState(0)
  const [point, setPoint] = useState(-1)
  const max = niceMax(series.flatMap((s) => s.values))
  const x = point >= 0 && times.length > 1 ? (point / (times.length - 1)) * width : null
  return (
    <ChartFrame title={title} caption={point >= 0 ? pointLabel(times[point]) : `até ${numberLabel(max, 1)} ${unit}`.trim()}>
      <Pressable accessible accessibilityRole="image" accessibilityLabel={title} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={(e) => setPoint(nearestIndex(e.nativeEvent.locationX, width, times.length))}>
        <Canvas style={styles.canvas} pointerEvents="none">
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} p1={vec(0, HEIGHT * f)} p2={vec(width, HEIGHT * f)} color={colors.borderSubtle} strokeWidth={1} />
          ))}
          {width > 0
            ? series.map((s) => (
                <Path key={s.label} path={chartPath(s.values, width, HEIGHT, max)} style="stroke" color={VIZ[s.slot]} strokeWidth={2} strokeCap="round" strokeJoin="round">
                  {s.dashed ? <DashPathEffect intervals={[6, 5]} /> : null}
                </Path>
              ))
            : null}
          {x === null ? null : <Line p1={vec(x, 0)} p2={vec(x, HEIGHT)} color={colors.borderStrong} strokeWidth={1} />}
        </Canvas>
      </Pressable>
      <View style={styles.range} importantForAccessibility="no-hide-descendants">
        <Text maxFontSizeMultiplier={1.5} style={styles.edge}>
          {pointLabel(times[0])}
        </Text>
        <Text maxFontSizeMultiplier={1.5} style={styles.edge}>{pointLabel(times[times.length - 1])}</Text>
      </View>
      <Legend series={series} index={point} unit={unit} />
    </ChartFrame>
  )
}

const styles = StyleSheet.create({
  canvas: { height: HEIGHT },
  range: { flexDirection: 'row', justifyContent: 'space-between' },
  edge: { color: colors.textMuted, fontSize: fontSize.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mark: { width: 16, height: 0, borderTopWidth: 2 },
  label: { color: colors.textSecondary, fontSize: fontSize.sm },
  value: { color: colors.textStrong, fontVariant: ['tabular-nums'] }
})
