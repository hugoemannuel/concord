import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

interface PillProps {
  label: string
  icon?: keyof typeof Ionicons.glyphMap
  /** Escolha marcada; sem ela, é um botão comum. */
  selected?: boolean
  disabled?: boolean
  onPress: () => void
}

/** Botão pequeno que divide a linha com outros: valores rápidos, prazos, modos e o "Gerenciar". */
export function Pill({ label, icon, selected, disabled = false, onPress }: PillProps) {
  const color = selected ? colors.white : colors.textStrong
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, ...(selected === undefined ? {} : { selected }) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [parte.pill, selected && parte.pillOn, pressed && parte.pressed, disabled && parte.disabled]}
    >
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <Text style={[parte.pillText, { color }]}>{label}</Text>
    </Pressable>
  )
}

/** Título de uma parte do painel ("Seu palpite", "Gerenciar"). */
export function PartTitle({ text }: { text: string }) {
  return (
    <Text accessibilityRole="header" style={parte.title}>
      {text}
    </Text>
  )
}

export const parte = StyleSheet.create({
  stack: { gap: spacing.md },
  tight: { gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  box: { gap: spacing.xs, borderRadius: radius.md, backgroundColor: colors.bgSurface, padding: spacing.md },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  strong: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  pill: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.md, backgroundColor: colors.bgAccent, paddingHorizontal: spacing.md },
  pillOn: { backgroundColor: colors.brand },
  pillText: { fontSize: fontSize.sm, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 }
})
