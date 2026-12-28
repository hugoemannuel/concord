import { Ionicons } from '@expo/vector-icons'
import { StyleSheet } from 'react-native'
import { colors, darkColors, MIN_TOUCH, radius } from '../theme/tokens'
import { RIPPLE_ON_COLOR, Touchable } from './Touchable'

interface IconButtonProps {
  icon: keyof typeof Ionicons.glyphMap
  /** Texto lido pelo leitor de tela (e usado nos testes). */
  label: string
  onPress: () => void
  /** Destaca o botão (ex.: microfone silenciado fica vermelho). */
  danger?: boolean
  /** Por cima de foto, vídeo ou fundo sempre escuro: não segue o tema claro. */
  onMedia?: boolean
  disabled?: boolean
}

/** Botão só de ícone: caixa de 44 dp e alvo de 48. */
export function IconButton({ icon, label, onPress, danger = false, onMedia = false, disabled = false }: IconButtonProps) {
  const palette = onMedia ? darkColors : colors
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      ripple={onMedia ? RIPPLE_ON_COLOR : undefined}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Ionicons name={icon} size={22} color={danger ? palette.textDanger : palette.interactiveNormal} />
    </Touchable>
  )
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  button: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }
})
