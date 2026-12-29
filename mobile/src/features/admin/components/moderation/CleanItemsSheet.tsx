import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { useEditForm } from '../../hooks/useEditForm'
import type { EditOutcome } from '../../lib/userModeration'
import { EditSheet, type EditSheetBase } from './EditSheet'

interface CleanItemsSheetProps<T extends string> extends EditSheetBase {
  title: string
  text: string
  warning?: string
  options: readonly { item: T; label: string; preview: string | null; empty: boolean }[]
  /** Já se sabe que não há nada para limpar. */
  allEmpty: boolean
  toggle: (selected: T[], item: T) => T[]
  validate: (items: T[], reason: string) => string | null
  onSave: (items: T[], reason: string) => Promise<EditOutcome>
}

/** Limpar partes de um perfil (de conta ou de servidor): começa sem nada marcado, e o que já está vazio não marca. */
export function CleanItemsSheet<T extends string>({ options, allEmpty, toggle, validate, onSave, ...sheet }: CleanItemsSheetProps<T>) {
  const [selected, setSelected] = useState<T[]>([])
  const form = useEditForm(
    (reason) => validate(selected, reason),
    (reason) => onSave(selected, reason),
    sheet.onClose
  )
  const change = (item: T): void => {
    setSelected((cur) => toggle(cur, item))
    form.clearError()
  }
  return (
    <EditSheet {...sheet} submit="Limpar selecionados" tone="danger" locked={allEmpty || selected.length === 0} form={form}>
      {allEmpty ? <Text style={styles.empty}>Nenhum item preenchido para limpar.</Text> : null}
      <View style={styles.items}>
        {options.map((o) => (
          <SwitchRow
            key={o.item}
            title={o.label}
            description={o.empty ? 'Já está vazio' : (o.preview ?? undefined)}
            value={selected.includes(o.item)}
            disabled={sheet.pending || o.empty}
            onChange={() => change(o.item)}
          />
        ))}
      </View>
    </EditSheet>
  )
}

const styles = StyleSheet.create({
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  items: { gap: spacing.xs }
})
