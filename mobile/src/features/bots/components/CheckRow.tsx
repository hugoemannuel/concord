import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'

/** Uma opção de marcar, com a linha inteira tocável. */
export function CheckRow({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} onPress={onToggle} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? colors.textBrand : colors.interactiveNormal} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.75 },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm }
})
