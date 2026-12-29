import type { RefObject } from 'react'
import { StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { charCounter } from '../../lib/messageLimit'

const LINE = 22
/** Linhas que o campo mostra antes de rolar por dentro. */
const MAX_LINES = 6

/** Altura máxima do campo: seis linhas na letra da pessoa, sem passar de um quarto da tela (sobra lugar com o teclado aberto). */
export function maxFieldHeight(screenHeight: number, fontScale: number): number {
  return Math.max(MIN_TOUCH, Math.min(LINE * MAX_LINES * fontScale + spacing.sm * 2, screenHeight / 4))
}

interface ComposerFieldProps {
  inputRef: RefObject<TextInputInstance | null>
  /** Rótulo para o leitor de tela, ex.: "Mensagem para #geral". */
  label: string
  placeholder: string
  value: string
  onChangeText: (text: string) => void
  onSelect: (end: number, start: number) => void
}

/** O campo de texto: cresce com o que se escreve até um limite e daí rola por dentro; perto do limite de letras, conta. */
export function ComposerField({ inputRef, label, placeholder, value, onChangeText, onSelect }: ComposerFieldProps) {
  const { height, fontScale } = useWindowDimensions()
  const counter = charCounter(value)
  return (
    <View style={styles.box}>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        value={value}
        onChangeText={onChangeText}
        onSelectionChange={(e) => onSelect(e.nativeEvent.selection.end, e.nativeEvent.selection.start)}
        multiline
        textAlignVertical="center"
        style={[styles.input, { maxHeight: maxFieldHeight(height, fontScale) }]}
      />
      {counter ? <Text style={[styles.counter, counter.over && styles.over]}>{counter.label}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flex: 1, minWidth: 0 },
  input: { minHeight: MIN_TOUCH, borderRadius: radius.lg, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  counter: { alignSelf: 'flex-end', paddingTop: 2, color: colors.textMuted, fontSize: fontSize.xs, fontVariant: ['tabular-nums'] },
  over: { color: colors.textDanger, fontWeight: '600' }
})
