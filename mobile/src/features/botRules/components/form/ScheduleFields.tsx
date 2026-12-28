import { Pressable, StyleSheet, Text, View } from 'react-native'
import { maskTime } from '../../../../shared/lib/dateText'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { ChipGroup } from '../../../settings/components/profile/controls'
import type { Trigger } from '../../api/rules'
import { intervalText, INTERVALS } from '../../lib/intervals'
import { dayName } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import { ChoiceField } from '../fields/ChoiceField'
import { TextField } from '../fields/TextField'

const DAYS = [0, 1, 2, 3, 4, 5, 6]
const MODES = [
  { id: 'hora', label: 'Numa hora certa' },
  { id: 'intervalo', label: 'De tempos em tempos' }
]

/** Os sete dias; nenhum ou todos marcados = todo dia. */
function Weekdays({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const toggle = (day: number): void => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort())
  return (
    <View style={styles.week}>
      <View accessibilityLabel="Dias da semana" style={styles.days}>
        {DAYS.map((day) => {
          const on = value.includes(day)
          return (
            <Pressable key={day} accessibilityRole="checkbox" accessibilityLabel={dayName(day)} accessibilityState={{ checked: on }} onPress={() => toggle(day)} style={[styles.day, on && styles.dayOn]}>
              <Text style={[styles.dayText, on && styles.dayTextOn]}>{dayName(day).slice(0, 3)}</Text>
            </Pressable>
          )
        })}
      </View>
      <Text style={styles.hint}>{value.length === 0 ? 'Sem escolher, é todo dia.' : 'Só nos dias marcados.'}</Text>
    </View>
  )
}

interface ScheduleFieldsProps {
  trigger: Trigger
  errors: FieldErrors
  onChange: (trigger: Trigger) => void
}

function EveryField({ every, error, onChange }: { every: number; error?: string; onChange: ScheduleFieldsProps['onChange'] }) {
  const options = INTERVALS.includes(every) ? INTERVALS : [every, ...INTERVALS]
  return <ChoiceField label="A cada" value={String(every)} options={options.map((m) => ({ value: String(m), label: intervalText(m) }))} error={error} onChange={(m) => onChange({ type: 'schedule', every_minutes: Number(m) })} />
}

/** Hora marcada ou de tempos em tempos. */
export function ScheduleFields({ trigger, errors, onChange }: ScheduleFieldsProps) {
  const every = trigger.every_minutes
  const pickMode = (id: string): void => onChange(id === 'hora' ? { type: 'schedule', daily_at: trigger.daily_at ?? '09:00' } : { type: 'schedule', every_minutes: every ?? 60 })
  return (
    <View style={styles.fields}>
      <ChipGroup label="Quando" options={MODES} value={every ? 'intervalo' : 'hora'} onPick={pickMode} />
      {every ? (
        <EveryField every={every} error={errors.every_minutes} onChange={onChange} />
      ) : (
        <>
          <TextField label="Hora" value={trigger.daily_at ?? ''} placeholder="HH:MM" keyboardType="number-pad" maxLength={5} hint="Horário de Brasília." error={errors.daily_at} onChange={(typed) => onChange({ ...trigger, daily_at: maskTime(typed) })} />
          <Weekdays value={trigger.weekdays ?? []} onChange={(weekdays) => onChange({ ...trigger, weekdays: weekdays.length ? weekdays : undefined })} />
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  fields: { gap: spacing.md },
  week: { gap: spacing.xs },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  day: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: veil(0.1) },
  dayOn: { backgroundColor: colors.brand },
  dayText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' },
  dayTextOn: { color: colors.white },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
