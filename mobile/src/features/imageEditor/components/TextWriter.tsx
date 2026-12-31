import { StyleSheet, TextInput, View } from 'react-native'
import { darkColors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { TextTool } from '../hooks/useTextTool'
import type { TextLayer } from '../lib/layers'
import { MAX_TEXT, readableOn } from '../lib/texts'
import { Choice, ChoiceRow } from './Choice'
import { ColorChoices } from './PenBar'

interface WriterProps {
  draft: TextLayer
  tool: TextTool
}

/** O campo por cima da foto, com a cara que o texto vai ter. */
export function TextWriter({ draft, tool }: WriterProps) {
  const look = draft.filled ? { backgroundColor: draft.color, color: readableOn(draft.color) } : { color: draft.color }
  return (
    <View style={styles.veil}>
      <TextInput
        autoFocus
        multiline
        value={draft.text}
        maxLength={MAX_TEXT}
        accessibilityLabel="Texto na foto"
        placeholder="Escreva…"
        placeholderTextColor={darkColors.textMuted}
        onChangeText={(text) => tool.change({ text })}
        style={[styles.input, look]}
      />
    </View>
  )
}

/** Cor da letra e o fundo. */
export function TextBar({ draft, tool }: WriterProps) {
  return (
    <ChoiceRow>
      <ColorChoices color={draft.color} onColor={(color) => tool.change({ color })} />
      <Choice label="Fundo" selected={draft.filled} onSelect={() => tool.change({ filled: !draft.filled })} />
    </ChoiceRow>
  )
}

const styles = StyleSheet.create({
  veil: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  input: { minWidth: 160, maxWidth: '100%', maxHeight: '100%', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.lg, fontSize: fontSize.xxl, fontWeight: '600', textAlign: 'center' }
})
