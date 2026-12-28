import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

interface OptionRowProps {
  label: string
  hint?: string
  icon?: keyof typeof Ionicons.glyphMap
  selected: boolean
  disabled?: boolean
  onPress: () => void
}

/** Uma escolha entre várias (saída de som, qualidade): a marcada leva o sinal de certo. */
export function OptionRow({ label, hint, icon, selected, disabled = false, onPress }: OptionRowProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {icon ? <Ionicons name={icon} size={20} color={colors.interactiveNormal} /> : null}
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.textBrand} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgInput },
  selected: { backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  texts: { flex: 1, gap: 2 },
  label: { color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
