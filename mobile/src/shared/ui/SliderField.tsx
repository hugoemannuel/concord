import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../theme/tokens'
import { Slider } from './Slider'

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

/** A régua com o nome e o valor em cima. */
export function SliderField({ label, display, step = 1, ...range }: SliderFieldProps) {
  return (
    <View>
      <View style={styles.head}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{display}</Text>
      </View>
      <View style={styles.rail}>
        <Slider label={label} display={display} step={step} {...range} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  value: { color: colors.textMuted, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  // A bolinha passa metade para fora da régua nas pontas.
  rail: { flexDirection: 'row', marginHorizontal: spacing.md }
})
