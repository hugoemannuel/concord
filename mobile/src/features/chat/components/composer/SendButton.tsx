import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet } from 'react-native'
import { colors, MIN_TOUCH } from '../../../../shared/theme/tokens'

/** Enviar (ou Salvar, editando): redondo e do tamanho do toque, para caber ao lado do campo em telas estreitas. */
export function SendButton({ editing, disabled, onPress }: { editing: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={editing ? 'Salvar edição' : 'Enviar'}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.off]}
    >
      <Ionicons name={editing ? 'checkmark' : 'send'} size={editing ? 24 : 18} color={colors.white} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { width: MIN_TOUCH, height: MIN_TOUCH, flexShrink: 0, borderRadius: MIN_TOUCH / 2, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  off: { opacity: 0.4 }
})
