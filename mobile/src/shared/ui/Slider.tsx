import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { percent } from '../lib/hsv'
import { clampTo, fractionOf, valueAt, type SliderRange } from '../lib/sliderValue'
import { colors, MIN_TOUCH, radius, veil } from '../theme/tokens'
import { sidewaysHandlers, type DragStart } from './dragPoint'
import { SideClaim } from './SideClaim'

interface SliderProps extends SliderRange {
  label: string
  /** O valor em palavras ("Média", "6 px"), para o leitor de tela. */
  display: string
  value: number
  onChange: (value: number) => void
}

/** Régua: arrastar para os lados ou tocar no ponto. Para cima e para baixo a tela continua rolando. */
export function Slider({ label, display, value, onChange, ...range }: SliderProps) {
  const [width, setWidth] = useState(0)
  const [start] = useState<DragStart>(() => ({ x: 0, y: 0 }))
  const set = (next: number): void => {
    if (next !== value) onChange(next)
  }
  const at = (x: number): void => set(valueAt(x, width, range))
  const filled = percent(fractionOf(value, range))
  return (
    <SideClaim>
      <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} {...sidewaysHandlers(start, { onPoint: at })} style={styles.slider}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: display }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => set(clampTo(value + (nativeEvent.actionName === 'increment' ? range.step : -range.step), range))}
          onPress={({ nativeEvent }) => at(nativeEvent.locationX)}
          style={styles.touch}
        >
          <View pointerEvents="none" style={styles.track}>
            <View style={[styles.fill, { width: filled }]} />
            <View style={[styles.thumb, { left: filled }]} />
          </View>
        </Pressable>
      </View>
    </SideClaim>
  )
}

const THUMB = 22
const styles = StyleSheet.create({
  slider: { flex: 1 },
  touch: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  track: { height: 6, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: veil(0.15) },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: colors.brand },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, marginLeft: -THUMB / 2, borderRadius: THUMB / 2, backgroundColor: colors.white, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.45)' }
})
