import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { ThemeColors } from '../../../shared/theme/savedTheme'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

/** Uma miniatura do app com as cores do tema: a lista, o chat e o destaque. */
export function ThemePreview({ theme, height = 72 }: { theme: ThemeColors; height?: number }) {
  const c = theme.colors
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.preview, { height, backgroundColor: c.bgPrimary }]}>
      <View style={[styles.side, { backgroundColor: c.bgSecondary }]}>
        <View style={[styles.line, { width: '80%', backgroundColor: c.textStrong }]} />
        <View style={[styles.line, { width: '60%', backgroundColor: c.textMuted }]} />
      </View>
      <View style={styles.chat}>
        <View style={[styles.line, { width: '70%', backgroundColor: c.textNormal }]} />
        <View style={[styles.line, { width: '45%', backgroundColor: c.textMuted }]} />
        <View style={[styles.button, { backgroundColor: c.brand }]} />
      </View>
    </View>
  )
}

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
  preview: { flexDirection: 'row', borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSubtle },
  side: { width: '34%', gap: 6, padding: 6 },
  chat: { flex: 1, gap: 6, padding: 6 },
  line: { height: 6, borderRadius: 3 },
  button: { width: 28, height: 12, borderRadius: 4, marginTop: 'auto', alignSelf: 'flex-end' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
