import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { ThemeColors } from '../../../shared/theme/savedTheme'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { ThemePreview } from './ThemePreview'

interface ThemeCardProps {
  label: string
  description?: string
  theme: ThemeColors
  selected: boolean
  disabled?: boolean
  onSelect: () => void
}

export function ThemeCard({ label, description, theme, selected, disabled = false, onSelect }: ThemeCardProps) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityHint={description} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onSelect} style={({ pressed }) => [styles.card, selected && styles.cardOn, (pressed || disabled) && styles.dim]}>
      <ThemePreview theme={theme} />
      <View style={styles.labelRow}>
        <Text numberOfLines={1} style={styles.label}>
          {label}
        </Text>
        {selected ? <Ionicons name="checkmark-circle" size={18} color={colors.textStrong} /> : null}
      </View>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { flexGrow: 1, flexBasis: '46%', maxWidth: '100%', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  cardOn: { borderColor: colors.textStrong },
  dim: { opacity: 0.6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
