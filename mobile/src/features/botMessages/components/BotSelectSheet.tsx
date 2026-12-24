import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { emojiText, nextSelection, selectReady, type SelectView } from '../lib/componentView'
import type { SelectOption } from '../lib/types'
import { ComponentEmojiMark } from './ComponentEmojiMark'

function OptionRow({ option, many, selected, onPick }: { option: SelectOption; many: boolean; selected: boolean; onPick: () => void }) {
  return (
    <Pressable
      accessibilityRole={many ? 'checkbox' : 'radio'}
      accessibilityLabel={option.description ? `${option.label}, ${option.description}` : option.label}
      accessibilityState={{ checked: selected }}
      onPress={onPick}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ComponentEmojiMark emoji={emojiText(option.emoji)} />
      <View style={styles.texts}>
        <Text style={styles.label}>{option.label}</Text>
        {option.description ? <Text style={styles.description}>{option.description}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.textBrand} /> : null}
    </Pressable>
  )
}

interface BotSelectSheetProps {
  view: SelectView
  selected: string[]
  onConfirm: (values: string[]) => void
  onClose: () => void
}

/** As opções da lista de um bot. Uma escolha só confirma na hora; várias, pelo botão. */
export function BotSelectSheet({ view, selected: initial, onConfirm, onClose }: BotSelectSheetProps) {
  const [selected, setSelected] = useState(initial)
  const many = view.max > 1
  const pick = (value: string): void => {
    const next = nextSelection(view.options, selected, value, view.max)
    setSelected(next)
    if (!many) onConfirm(next)
  }
  return (
    <ModalSheet title={view.placeholder} onClose={onClose}>
      <View accessibilityRole={many ? 'list' : 'radiogroup'} style={styles.list}>
        {view.options.map((option, i) => (
          <OptionRow key={`${option.value}:${i}`} option={option} many={many} selected={selected.includes(option.value)} onPick={() => pick(option.value)} />
        ))}
      </View>
      {many ? (
        <View style={styles.footer}>
          <Text accessibilityLiveRegion="polite" style={styles.count}>
            {selected.length} de {view.max}
          </Text>
          <Button title="Confirmar" disabled={!selectReady(selected, view.min)} onPress={() => onConfirm(selected)} />
        </View>
      ) : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  pressed: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0 },
  label: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' },
  description: { color: colors.textMuted, fontSize: fontSize.sm },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  count: { color: colors.textMuted, fontSize: fontSize.sm }
})
