import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { hsvToHex, hueFromPoint, percent, stepHue } from '../../lib/hsv'
import { colors, MIN_TOUCH, radius } from '../../theme/tokens'
import { dragHandlers } from '../dragPoint'
import { SideClaim } from '../SideClaim'

interface HueSliderProps {
  hue: number
  label: string
  onChange: (hue: number) => void
  onEnd: () => void
}

/** O círculo de matizes aberto numa barra (vermelho, amarelo, verde, ciano, azul, magenta). */
const HUES = 'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'

/** Barra de matiz 0–359: tocar ou arrastar. */
export function HueSlider({ hue, label, onChange, onEnd }: HueSliderProps) {
  const [width, setWidth] = useState(0)
  const value = Math.round(hue)
  return (
    <SideClaim>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${label}: matiz`}
        accessibilityValue={{ text: `${value} graus` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          onChange(stepHue(hue, nativeEvent.actionName === 'increment' ? 1 : -1))
          onEnd()
        }}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        {...dragHandlers({ onPoint: (x) => onChange(hueFromPoint(x, width)), onEnd })}
        style={styles.touch}
      >
        <View pointerEvents="none" style={[styles.bar, { backgroundImage: HUES }]}>
          <View style={[styles.thumb, { left: percent(value / 359), backgroundColor: hsvToHex({ h: value, s: 1, v: 1 }) }]} />
        </View>
      </View>
    </SideClaim>
  )
}

const THUMB = 28
const styles = StyleSheet.create({
  touch: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  bar: { height: 20, borderRadius: radius.pill, justifyContent: 'center' },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, marginLeft: -THUMB / 2, borderRadius: THUMB / 2, borderWidth: 2, borderColor: colors.white, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.5)' }
})
