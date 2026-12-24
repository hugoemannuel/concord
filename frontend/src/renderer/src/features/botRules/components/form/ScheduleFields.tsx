import { ChipGroup } from '../../../settings/components/profile/controls'
import type { Trigger } from '../../api/rules'
import { dayName } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import Field from '../fields/Field'
import TextField from '../fields/TextField'

const INTERVALS = [5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 10080]

const intervalText = (minutes: number): string => {
  if (minutes < 60) return `${minutes} minutos`
  if (minutes < 1440) return minutes === 60 ? '1 hora' : `${minutes / 60} horas`
  return minutes === 1440 ? '1 dia' : minutes === 10080 ? '1 semana' : `${minutes} minutos`
}

/** Os sete dias; nenhum ou todos marcados = todo dia. */
function Weekdays({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }): React.JSX.Element {
  const all = value.length === 0
  const toggle = (day: number): void =>
    onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort())
  return (
    <div role="group" aria-label="Dias da semana" className="flex flex-wrap gap-1.5">
      {[0, 1, 2, 3, 4, 5, 6].map((day) => (
        <button
          key={day}
          type="button"
          aria-label={dayName(day)}
          aria-pressed={value.includes(day)}
          onClick={() => toggle(day)}
          className={`focus-ring min-h-10 min-w-11 cursor-pointer rounded-md px-2 text-ds-sm font-medium transition-colors ${
            value.includes(day) ? 'bg-brand text-white' : 'bg-fg/10 text-normal hover:bg-fg/15'
          }`}
        >
          {dayName(day).slice(0, 3)}
        </button>
      ))}
      <p className="w-full text-ds-xs text-muted">{all ? 'Sem escolher, é todo dia.' : 'Só nos dias marcados.'}</p>
    </div>
  )
}

/** Hora marcada ou de tempos em tempos. */
export default function ScheduleFields({
  trigger,
  errors,
  onChange
}: {
  trigger: Trigger
  errors: FieldErrors
  onChange: (trigger: Trigger) => void
}): React.JSX.Element {
  const every = trigger.every_minutes
  const options = every && !INTERVALS.includes(every) ? [every, ...INTERVALS] : INTERVALS
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ChipGroup
        label="Quando"
        className="grid-cols-1 sm:grid-cols-2"
        options={[
          { id: 'hora', label: 'Numa hora certa' },
          { id: 'intervalo', label: 'De tempos em tempos' }
        ]}
        value={every ? 'intervalo' : 'hora'}
        onPick={(id) =>
          onChange(id === 'hora' ? { type: 'schedule', daily_at: trigger.daily_at ?? '09:00' } : { type: 'schedule', every_minutes: every ?? 60 })
        }
      />
      {every ? (
        <Field label="A cada" error={errors.every_minutes}>
          {(ids) => (
            <select
              {...ids}
              value={every}
              onChange={(e) => onChange({ type: 'schedule', every_minutes: Number(e.target.value) })}
              className="glass-input"
            >
              {options.map((m) => (
                <option key={m} value={m}>
                  {intervalText(m)}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : (
        <>
          <TextField
            label="Hora"
            type="time"
            value={trigger.daily_at ?? ''}
            hint="Horário de Brasília."
            error={errors.daily_at}
            onChange={(daily_at) => onChange({ ...trigger, daily_at })}
          />
          <Weekdays
            value={trigger.weekdays ?? []}
            onChange={(weekdays) => onChange({ ...trigger, weekdays: weekdays.length ? weekdays : undefined })}
          />
        </>
      )}
    </div>
  )
}
