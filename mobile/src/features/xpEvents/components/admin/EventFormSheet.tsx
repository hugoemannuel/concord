import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { DateTimeField } from '../../../../shared/ui/DateFields'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SelectField } from '../../../../shared/ui/SelectField'
import { ChipsField } from '../../../team/components/kit/Fields'
import { saveXpEvent } from '../../lib/saveXpEvent'
import {
  adminXpErrorMessage,
  defaultDraft,
  draftFromEvent,
  durationPresets,
  formatMinutes,
  kindOptions,
  maxDurationMinutes,
  validateDraft,
  type AdminXpEvent,
  type RandomXpEventKind,
  type XpEventDraft
} from '../../lib/xpEventsAdmin'

const MODES = [
  { value: 'now' as const, label: 'Começar agora' },
  { value: 'schedule' as const, label: 'Agendar data' }
]
const KINDS = kindOptions().map((o) => ({ value: o.kind, label: o.label }))

function submitLabel(editing: boolean, mode: XpEventDraft['mode']): string {
  if (editing) return 'Salvar alteração'
  return mode === 'now' ? 'Disparar agora' : 'Agendar evento'
}

interface FieldsProps {
  draft: XpEventDraft
  /** Evento sorteado pode durar mais que o manual. */
  manual: boolean
  onChange: (patch: Partial<XpEventDraft>) => void
}

function DurationFields({ draft, manual, onChange }: FieldsProps) {
  const presets = durationPresets(draft.kind, manual).map((m) => ({ value: m, label: formatMinutes(m) }))
  return (
    <>
      <Input
        label="Duração (minutos)"
        keyboardType="number-pad"
        value={Number.isNaN(draft.minutes) ? '' : String(draft.minutes)}
        onChangeText={(text) => onChange({ minutes: text === '' ? Number.NaN : Number(text) })}
      />
      <ChipsField legend="Duração" options={presets} selected={[draft.minutes]} onToggle={(minutes) => onChange({ minutes })} />
    </>
  )
}

interface EventFormSheetProps {
  /** null = evento novo. */
  editing: AdminXpEvent | null
  onSaved: () => void
  onClose: () => void
}

/** Criar, agendar ou mudar a data de um evento de XP. O erro fica na folha. */
export function EventFormSheet({ editing, onSaved, onClose }: EventFormSheetProps) {
  const [draft, setDraft] = useState<XpEventDraft>(() => (editing ? draftFromEvent(editing) : defaultDraft()))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const manual = editing?.manual ?? true

  const change = (patch: Partial<XpEventDraft>): void => {
    setDraft((d) => ({ ...d, ...patch }))
    setError(null)
  }
  const changeKind = (kind: RandomXpEventKind): void => change({ kind, minutes: Math.min(draft.minutes, maxDurationMinutes(kind, manual)) })
  const submit = async (): Promise<void> => {
    const problem = validateDraft(draft, manual)
    if (problem) return setError(problem)
    setSaving(true)
    try {
      showToast(await saveXpEvent(draft, editing?.id ?? null))
      onSaved()
      onClose()
    } catch (err) {
      setError(adminXpErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <ModalSheet title={editing ? 'Alterar evento de XP' : 'Novo evento de XP'} onClose={saving ? undefined : onClose}>
      {editing ? null : <ChipsField legend="Quando começar" options={MODES} selected={[draft.mode]} onToggle={(mode) => change({ mode })} />}
      <SelectField label="Tipo" value={draft.kind} options={KINDS} onChange={(kind) => changeKind(kind as RandomXpEventKind)} />
      {draft.mode === 'schedule' ? <DateTimeField label="Início (horário local)" value={draft.startsAt} onChange={(startsAt) => change({ startsAt })} /> : null}
      <DurationFields draft={draft} manual={manual} onChange={change} />
      <Text style={styles.hint}>Feriados e sobreposições com outros eventos são bloqueados automaticamente. Multiplicador fixo em 2x.</Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={saving} onPress={onClose} />
        <Button title={submitLabel(editing !== null, draft.mode)} loading={saving} onPress={() => void submit()} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
