import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet } from 'react-native'
import { colors, darkColors, MIN_TOUCH, radius } from '../theme/tokens'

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

/** Botão só de ícone com alvo de toque de 44 dp. */
export function IconButton({ icon, label, onPress, danger = false, onMedia = false, disabled = false }: IconButtonProps) {
  const palette = onMedia ? darkColors : colors
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: palette.bgAccent }, disabled && { opacity: 0.4 }]}
    >
      <Ionicons name={icon} size={22} color={danger ? palette.textDanger : palette.interactiveNormal} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }
})
