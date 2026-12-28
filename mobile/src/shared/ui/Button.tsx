import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native'
import { brandFill, colors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'

// contrast: ação principal sem a cor da marca (clara, texto escuro), como no desktop.
type Variant = 'primary' | 'secondary' | 'danger' | 'contrast'

interface ButtonProps {
  title: string
  /** Nome para o leitor de tela, quando o texto visível não basta (ex.: "Aceitar Bia"). */
  label?: string
  onPress: () => void
  variant?: Variant
  /** Enviando: o botão fica desativado e mostra o indicador. */
  loading?: boolean
  disabled?: boolean
}

const BACKGROUND: Record<Variant, string> = {
  primary: colors.brand,
  secondary: colors.bgAccent,
  danger: colors.redStrong,
  contrast: colors.textStrong
}

const TEXT: Record<Variant, string> = {
  primary: colors.white,
  secondary: colors.textStrong,
  danger: colors.white,
  contrast: colors.bgTertiary
}

export function Button({ title, label, onPress, variant = 'primary', loading = false, disabled = false }: ButtonProps) {
  const inactive = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: BACKGROUND[variant] },
        variant === 'primary' && brandFill,
        pressed && styles.pressed,
        inactive && styles.inactive
      ]}
    >
      {loading ? (
        <ActivityIndicator color={TEXT[variant]} />
      ) : (
        <Text style={[styles.title, { color: TEXT[variant] }]}>{title}</Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: { fontSize: fontSize.md, fontWeight: '600' },
  pressed: { opacity: 0.85 },
  inactive: { opacity: 0.5 }
})
