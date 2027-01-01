import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { areaFromPoint, hsvToHex, percent, stepArea, type Hsv } from '../../lib/hsv'
import { colors, radius } from '../../theme/tokens'
import { dragHandlers } from '../dragPoint'
import { SideClaim } from '../SideClaim'

interface ColorAreaProps {
  hsv: Hsv
  label: string
  onChange: (next: Hsv) => void
  onEnd: () => void
}

/** Brilho de baixo para cima e saturação da esquerda para a direita, sobre o matiz. */
const SHADES = 'linear-gradient(to top, #000000, rgba(0, 0, 0, 0)), linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0))'

const ACTIONS = [
  { name: 'increment', label: 'Mais saturação' },
  { name: 'decrement', label: 'Menos saturação' },
  { name: 'brighter', label: 'Mais brilho' },
  { name: 'darker', label: 'Menos brilho' }
]
const STEPS: Record<string, ['s' | 'v', 1 | -1]> = { increment: ['s', 1], decrement: ['s', -1], brighter: ['v', 1], darker: ['v', -1] }

/** Área de saturação e brilho: tocar ou arrastar. */
export function ColorArea({ hsv, label, onChange, onEnd }: ColorAreaProps) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  return (
    <SideClaim>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${label}: saturação e brilho`}
        accessibilityValue={{ text: `Saturação ${percent(hsv.s)}, brilho ${percent(hsv.v)}` }}
        accessibilityActions={ACTIONS}
        onAccessibilityAction={({ nativeEvent }) => {
          const step = STEPS[nativeEvent.actionName]
          if (step) onChange(stepArea(hsv, ...step))
          onEnd()
        }}
        onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
        {...dragHandlers({ onPoint: (x, y) => onChange({ ...hsv, ...areaFromPoint(x, y, size) }), onEnd })}
        style={[styles.area, { backgroundColor: hsvToHex({ h: hsv.h, s: 1, v: 1 }), backgroundImage: SHADES }]}
      >
        <View pointerEvents="none" style={[styles.thumb, { left: percent(hsv.s), top: percent(1 - hsv.v), backgroundColor: hsvToHex(hsv) }]} />
      </View>
    </SideClaim>
  )
}

const THUMB = 24
const styles = StyleSheet.create({
  area: { width: '100%', height: 160, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, marginLeft: -THUMB / 2, marginTop: -THUMB / 2, borderRadius: THUMB / 2, borderWidth: 2, borderColor: colors.white, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.5)' }
})
