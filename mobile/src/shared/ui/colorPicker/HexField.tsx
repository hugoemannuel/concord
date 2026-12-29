import { useState } from 'react'
import { StyleSheet, TextInput } from 'react-native'
import { parseHexInput } from '../../lib/hsv'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../theme/tokens'

interface HexFieldProps {
  value: string
  label: string
  onChange: (hex: string) => void
}

/**
 * O código da cor: aceita digitar e colar (`abc`, `#AABBCC`). A cor muda assim que o texto vira uma cor válida; se ela
 * muda por fora (uma cor pronta, "Surpreenda-me"), o texto acompanha; ao sair do campo, volta à cor em uso.
 */
export function HexField({ value, label, onChange }: HexFieldProps) {
  const [text, setText] = useState(value)
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(value)
  }
  return (
    <TextInput
      accessibilityLabel={`${label} (código)`}
      value={text}
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={16}
      placeholder="#5865f2"
      placeholderTextColor={colors.textFaint}
      onChangeText={(next) => {
        setText(next)
        const hex = parseHexInput(next)
        if (!hex || hex === value) return
        setShown(hex)
        onChange(hex)
      }}
      onBlur={() => setText(value)}
      style={[styles.hex, parseHexInput(text) === null && styles.invalid]}
    />
  )
}

const styles = StyleSheet.create({
  hex: { flex: 1, minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md },
  invalid: { borderColor: colors.textDanger }
})
