import { useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, type TextInputInstance, type TextInputSelectionChangeEvent } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { Input } from '../../../../shared/ui/Input'
import { EmojiPickerSheet } from '../../../chat/components/EmojiPickerSheet'
import { messageToken } from '../../../emojis/lib/customEmojiSections'
import { insertAt, type Variable } from '../../lib/variables'

const FIRST_CHIPS = 4

/** As fichas: um toque põe a variável onde está o cursor. */
function VariableChips({ variables, onPick }: { variables: Variable[]; onPick: (token: string) => void }) {
  const [all, setAll] = useState(false)
  const shown = all ? variables : variables.slice(0, FIRST_CHIPS)
  return (
    <View accessibilityLabel="Colocar no texto" style={styles.chips}>
      {shown.map((v) => (
        <Pressable key={v.token} accessibilityRole="button" accessibilityLabel={v.label} onPress={() => onPick(v.token)} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
          <Text style={styles.chipText}>{v.label}</Text>
        </Pressable>
      ))}
      {variables.length > shown.length ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Mais…" onPress={() => setAll(true)} style={styles.more}>
          <Text style={styles.moreText}>Mais…</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

interface TemplateFieldProps {
  label: string
  value: string
  variables: Variable[]
  serverId?: string
  multiline?: boolean
  maxLength: number
  error?: string
  onChange: (text: string) => void
}

/** Texto com variáveis e emoji. Uma linha ou várias. */
export function TemplateField({ label, value, variables, serverId, multiline = true, maxLength, error, onChange }: TemplateFieldProps) {
  const selection = useRef<{ start: number; end: number } | null>(null)
  const input = useRef<TextInputInstance>(null)
  const [emoji, setEmoji] = useState(false)
  const remember = (e: TextInputSelectionChangeEvent): void => {
    selection.current = e.nativeEvent.selection
  }
  const insert = (token: string): void => {
    const { start, end } = selection.current ?? { start: value.length, end: value.length }
    const next = insertAt(value, start, end, token)
    if (next.text.length > maxLength) return
    selection.current = { start: next.caret, end: next.caret }
    onChange(next.text)
    // O texto novo só chega ao campo depois do render; aí o cursor vai para depois do que entrou.
    requestAnimationFrame(() => input.current?.setSelection?.(next.caret, next.caret))
  }
  return (
    <View style={styles.field}>
      <Input ref={input} label={label} value={value} maxLength={maxLength} multiline={multiline} error={error} onChangeText={onChange} onSelectionChange={remember} style={multiline ? styles.area : null} />
      <View style={styles.tools}>
        <VariableChips variables={variables} onPick={insert} />
        <IconButton icon="happy-outline" label={`Emoji em ${label.toLowerCase()}`} onPress={() => setEmoji(true)} />
      </View>
      {emoji ? <EmojiPickerSheet title="Escolher emoji" serverId={serverId} allowExternal customToken={messageToken} onSelect={insert} onClose={() => setEmoji(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  area: { minHeight: 96, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  tools: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: veil(0.1) },
  pressed: { opacity: 0.75 },
  chipText: { color: colors.textStrong, fontSize: fontSize.xs, fontWeight: '500' },
  more: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm },
  moreText: { color: colors.textLink, fontSize: fontSize.xs }
})
