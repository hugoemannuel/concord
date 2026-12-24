import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useRetrospectivaStore } from '../store/retrospectivaStore'

/** "Retrospectiva 2026" no meu perfil, só enquanto está aberta. */
export function RetrospectivaRow() {
  const available = useRetrospectivaStore((s) => s.available)
  const loading = useRetrospectivaStore((s) => s.loading)
  const year = useRetrospectivaStore((s) => s.year)
  if (!available) return null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading }}
      onPress={() => void useRetrospectivaStore.getState().show()}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Ionicons name="sparkles" size={18} color={colors.interactiveNormal} />
      <Text style={styles.label}>Retrospectiva {year}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { width: '100%', maxWidth: 480, alignSelf: 'center', minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.md }
})
