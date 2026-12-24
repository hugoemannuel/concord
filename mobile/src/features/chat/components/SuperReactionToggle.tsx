import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

/** Liga e desliga a super reação no seletor: ligado, o emoji escolhido vai com a animação. */
export function SuperReactionToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Super reação"
      accessibilityHint="O emoji estoura na tela de quem está vendo"
      accessibilityState={{ selected: on }}
      onPress={() => onChange(!on)}
      style={({ pressed }) => [styles.button, on && styles.on, pressed && styles.pressed]}
    >
      <Ionicons name="sparkles" size={16} color={on ? colors.textStrong : colors.textMuted} />
      <Text style={[styles.text, on && styles.textOn]}>Super</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  on: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.2)' },
  pressed: { backgroundColor: colors.bgAccent },
  text: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  textOn: { color: colors.textStrong }
})
