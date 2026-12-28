import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'

interface PeriodPickerProps {
  periods: readonly number[]
  days: number
  onChange: (days: number) => void
}

const label = (days: number): string => (days === 1 ? '24 h' : `${days} dias`)

/** Seletor de período, em dias (1 = 24 h). */
export function PeriodPicker({ periods, days, onChange }: PeriodPickerProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Período" style={styles.row}>
      {periods.map((d) => {
        const checked = d === days
        return (
          <Pressable key={d} accessibilityRole="radio" accessibilityLabel={label(d)} accessibilityState={{ checked }} onPress={() => onChange(d)} style={[styles.chip, checked && styles.chipOn]}>
            <Text style={[styles.text, checked && styles.textOn]}>{label(d)}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  chip: { minHeight: MIN_TOUCH, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  chipOn: { borderColor: colors.brand, backgroundColor: colors.brand },
  text: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  textOn: { color: colors.textStrong }
})
