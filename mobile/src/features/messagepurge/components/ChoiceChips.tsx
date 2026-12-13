import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'

/** Opções de escolha única, que quebram linha (como no desktop). */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange
}: {
  options: { id: T; label: string }[]
  value: T | undefined
  onChange: (id: T) => void
}) {
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const on = value === o.id
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.id)}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.bgSurface
  },
  chipOn: { borderColor: colors.borderStrong, backgroundColor: 'rgba(151, 151, 159, 0.2)' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  textOn: { color: colors.textStrong }
})
