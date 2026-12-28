import { useRef } from 'react'
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing, veil } from '../theme/tokens'
import { DragPad } from './DragPad'

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  /** De quanto em quanto o valor anda. */
  step?: number
  /** O valor como se lê ("50%", "Desligado"). */
  display: string
  onChange: (value: number) => void
}

const THUMB = 24
const ACTIONS = [{ name: 'increment' }, { name: 'decrement' }]

/** Um controle deslizante: tocar ou arrastar; no leitor de tela, aumentar e diminuir. */
export function SliderField({ label, value, min, max, step = 1, display, onChange }: SliderFieldProps) {
  // Se o dedo só queria rolar a tela, o valor volta a ser o de antes do toque.
  const before = useRef<number | null>(null)
  const set = (next: number): void => {
    const clamped = Math.min(max, Math.max(min, next))
    if (clamped !== value) onChange(clamped)
  }
  const onPoint = (x: number): void => {
    before.current ??= value
    set(min + Math.round((x * (max - min)) / step) * step)
  }
  const onAction = ({ nativeEvent }: AccessibilityActionEvent): void => {
    const big = Math.max(step, Math.round((max - min) / 20))
    set(value + (nativeEvent.actionName === 'increment' ? big : -big))
  }
  const cancel = (): void => {
    if (before.current !== null) onChange(before.current)
    before.current = null
  }
  const at = `${((value - min) / (max - min)) * 100}%` as const
  return (
    <View onTouchEnd={() => (before.current = null)}>
      <View style={styles.head}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{display}</Text>
      </View>
      <DragPad horizontal onPoint={onPoint} onCancel={cancel} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value, text: display }} accessibilityActions={ACTIONS} onAccessibilityAction={onAction} style={styles.pad}>
        <View style={styles.rail}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: at }]} />
          </View>
          <View style={[styles.thumb, { left: at }]} />
        </View>
      </DragPad>
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  value: { color: colors.textMuted, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  pad: { height: MIN_TOUCH },
  rail: { flex: 1, justifyContent: 'center', marginHorizontal: THUMB / 2 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: veil(0.16) },
  fill: { height: 6, backgroundColor: colors.brand },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, marginLeft: -THUMB / 2, borderRadius: THUMB / 2, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.white }
})
