import { ActivityIndicator, StyleSheet, Text } from 'react-native'
import { brandFill, colors, darkColors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'
import { RIPPLE_ON_COLOR, Touchable } from './Touchable'

// contrast: ação principal sem a cor da marca (clara, texto escuro), como no desktop.
// support: o dourado do apoio à Salinha, com texto escuro nos dois temas.
type Variant = 'primary' | 'secondary' | 'danger' | 'contrast' | 'support'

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
  contrast: colors.textStrong,
  support: colors.yellow
}

const TEXT: Record<Variant, string> = {
  primary: colors.white,
  secondary: colors.textStrong,
  danger: colors.white,
  contrast: colors.bgTertiary,
  support: darkColors.bgTertiary
}

// A onda precisa aparecer nos dois temas: o contraste é claro no escuro e escuro no claro.
const RIPPLE: Record<Variant, string | undefined> = {
  primary: RIPPLE_ON_COLOR,
  secondary: undefined,
  danger: RIPPLE_ON_COLOR,
  contrast: 'rgba(128, 128, 128, 0.4)',
  support: undefined
}

export function Button({ title, label, onPress, variant = 'primary', loading = false, disabled = false }: ButtonProps) {
  const inactive = disabled || loading
  return (
    <Touchable
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      ripple={RIPPLE[variant]}
      style={[styles.button, { backgroundColor: BACKGROUND[variant] }, variant === 'primary' && brandFill, inactive && styles.inactive]}
    >
      {loading ? (
        <ActivityIndicator color={TEXT[variant]} />
      ) : (
        <Text style={[styles.title, { color: TEXT[variant] }]}>{title}</Text>
      )}
    </Touchable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    // Com letra grande o texto quebra em linhas e o botão cresce junto.
    paddingVertical: spacing.sm,
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: { fontSize: fontSize.md, fontWeight: '600', textAlign: 'center' },
  inactive: { opacity: 0.5 }
})
