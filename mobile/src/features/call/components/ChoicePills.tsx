import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

interface ChoicePillsProps<T> {
  title: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Poucas opções curtas lado a lado (resolução, quadros), com a escolhida na cor da marca. */
export function ChoicePills<T extends string | number>({ title, options, value, onChange }: ChoicePillsProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.group}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.row}>
        {options.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: option.value === value }}
            onPress={() => onChange(option.value)}
            style={[styles.pill, option.value === value && styles.chosen]}
          >
            <Text style={[styles.label, option.value === value && styles.chosenLabel]}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  title: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { flexDirection: 'row', gap: spacing.xs },
  pill: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgInput },
  chosen: { backgroundColor: colors.brand },
  label: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600', textAlign: 'center' },
  chosenLabel: { color: colors.white }
})
