import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { SelectView } from '../lib/componentView'
import { BotSelectSheet } from './BotSelectSheet'

const chosenText = (view: SelectView, selected: string[]): string =>
  view.options
    .filter((o) => selected.includes(o.value))
    .map((o) => o.label)
    .join(', ')

/** Lista de seleção de um bot: a caixa mostra o que foi escolhido e abre as opções numa folha. */
export function BotSelect({ view, waiting, onChoose }: { view: SelectView; waiting: boolean; onChoose: (values: string[]) => void }) {
  const [selected, setSelected] = useState(view.initial)
  const [open, setOpen] = useState(false)
  const text = chosenText(view, selected)
  const inactive = view.disabled || waiting
  const confirm = (values: string[]): void => {
    setOpen(false)
    setSelected(values)
    onChoose(values)
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={text ? `${view.placeholder}: ${text}` : view.placeholder}
        accessibilityState={{ disabled: inactive, busy: waiting, expanded: open }}
        disabled={inactive}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.box, pressed && styles.pressed, inactive && styles.inactive]}
      >
        <Text numberOfLines={1} style={[styles.text, !text && styles.placeholder]}>
          {text || view.placeholder}
        </Text>
        {waiting ? <ActivityIndicator size="small" color={colors.textMuted} /> : <Ionicons name="chevron-down" size={18} color={colors.textMuted} />}
      </Pressable>
      {open ? <BotSelectSheet view={view} selected={selected} onConfirm={confirm} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 400, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  text: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm },
  placeholder: { color: colors.textMuted },
  pressed: { borderColor: colors.borderStrong },
  inactive: { opacity: 0.5 }
})
