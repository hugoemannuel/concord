import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { DateField } from '../../../shared/ui/DateFields'
import { Input } from '../../../shared/ui/Input'
import { SelectField } from '../../../shared/ui/SelectField'
import { DURATION_OPTIONS } from '../lib/duration'
import { MAX_GAME, type EndMode, type EventFormValues } from '../lib/eventForm'
import { GAME_OPTIONS, NO_GAME, OTHER_GAME } from '../lib/eventGame'
import { pickEventBanner } from '../lib/pickEventBanner'
import { RECURRENCE_OPTIONS, recurrenceLabel, type Recurrence } from '../lib/recurrence'
import { canPickReminder, MAX_REMINDERS, REMINDER_OPTIONS, toggleReminder } from '../lib/reminders'
import { EventBanner } from './EventBanner'

export interface EventFieldProps {
  values: EventFormValues
  onChange: (patch: Partial<EventFormValues>) => void
  disabled: boolean
}

/** Escolhe a imagem do banner: envia na hora e guarda só o id do arquivo no formulário. */
export function BannerField({ serverId, bannerId, onChange, onError }: { serverId: string; bannerId: string | null; onChange: (bannerId: string | null) => void; onError: (message: string) => void }) {
  const [localUri, setLocalUri] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const pick = async (): Promise<void> => {
    setUploading(true)
    const result = await pickEventBanner(serverId)
    setUploading(false)
    if (!result) return
    if (!result.ok) return onError(result.error)
    setLocalUri(result.uri)
    onChange(result.bannerId)
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Banner (opcional)</Text>
      <EventBanner bannerId={bannerId} localUri={localUri} />
      <Button title="Escolher imagem" variant="secondary" loading={uploading} onPress={() => void pick()} />
      {bannerId ? <Button title="Remover imagem" variant="secondary" onPress={() => onChange(null)} /> : null}
    </View>
  )
}

const DURATIONS = DURATION_OPTIONS.map((o) => ({ value: String(o.minutes), label: o.label }))

/** Quanto o evento dura: quando acaba, a sala própria dele (voz e texto) é apagada. */
export function DurationField({ values, onChange, disabled }: EventFieldProps) {
  return (
    <View style={styles.field}>
      <SelectField label="Duração" options={DURATIONS} value={String(values.durationMinutes)} onChange={(v) => onChange({ durationMinutes: Number(v) })} disabled={disabled} />
      <Text style={styles.hint}>A sala de voz e a de texto do evento abrem na hora de começar e são apagadas quando a duração acaba; só quem confirmar presença entra.</Text>
    </View>
  )
}

const GAMES = [{ value: NO_GAME, label: 'Nenhum jogo' }, ...GAME_OPTIONS, { value: OTHER_GAME, label: 'Outro jogo…' }]

/** O jogo do evento (opcional): um do catálogo ou "Outro jogo…" com nome livre. */
export function GameField({ values, onChange, disabled }: EventFieldProps) {
  return (
    <>
      <SelectField label="Jogo (opcional)" options={GAMES} value={values.gameChoice} onChange={(gameChoice) => onChange({ gameChoice })} disabled={disabled} />
      {values.gameChoice === OTHER_GAME ? <Input label="Nome do jogo" value={values.customGame} maxLength={MAX_GAME} editable={!disabled} onChangeText={(customGame) => onChange({ customGame })} /> : null}
    </>
  )
}

const END_OPTIONS: { value: EndMode; label: string }[] = [
  { value: 'never', label: 'Nunca' },
  { value: 'until', label: 'Em uma data' },
  { value: 'count', label: 'Depois de algumas vezes' }
]

/** Até quando repete: nunca acaba, em uma data ou depois de tantas vezes. */
function RecurrenceEnd({ values, onChange, disabled }: EventFieldProps) {
  const start = new Date(values.startsAt)
  return (
    <>
      {Number.isNaN(start.getTime()) ? null : <Text style={styles.hint}>{recurrenceLabel(values.recurrence, start)}</Text>}
      <SelectField label="Termina" options={END_OPTIONS} value={values.endMode} onChange={(v) => onChange({ endMode: v as EndMode })} disabled={disabled} />
      {values.endMode === 'until' ? <DateField label="Último dia" value={values.until} onChange={(until) => onChange({ until })} disabled={disabled} /> : null}
      {values.endMode === 'count' ? <Input label="Número de vezes" value={values.count} keyboardType="number-pad" editable={!disabled} onChangeText={(count) => onChange({ count })} /> : null}
    </>
  )
}

/** Repetição do evento: a regra e, se repete, até quando. */
export function RecurrenceFields(props: EventFieldProps) {
  const { values, onChange, disabled } = props
  return (
    <>
      <SelectField label="Repetir" options={RECURRENCE_OPTIONS} value={values.recurrence} onChange={(v) => onChange({ recurrence: v as Recurrence })} disabled={disabled} />
      {values.recurrence === 'none' ? null : <RecurrenceEnd {...props} />}
    </>
  )
}

/** Escolhe até duas antecedências para os avisos do Salinha Bot (a da hora de começar sempre sai). */
export function ReminderPicker({ values, onChange, disabled: locked }: EventFieldProps) {
  const selected = values.reminders
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{`Avisar antes (até ${MAX_REMINDERS})`}</Text>
      <View style={styles.chips}>
        {REMINDER_OPTIONS.map(({ minutes, label }) => {
          const disabled = locked || !canPickReminder(selected, minutes)
          const checked = selected.includes(minutes)
          return (
            <Pressable key={minutes} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => onChange({ reminders: toggleReminder(selected, minutes) })} style={[styles.chip, checked && styles.chipOn, disabled && styles.disabled]}>
              <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={18} color={checked ? colors.textStrong : colors.interactiveMuted} />
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
      <Text style={styles.hint}>O aviso na hora de começar sempre é enviado.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  chipOn: { borderColor: colors.borderStrong, backgroundColor: colors.bgAccent },
  chipText: { color: colors.textNormal, fontSize: fontSize.sm },
  disabled: { opacity: 0.5 }
})
