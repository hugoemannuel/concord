import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { SlidersIcon } from '../../../../shared/ui/icons'
import type { BotRule, RuleConditions } from '../../api/rules'
import { hasConditions } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import type { FieldErrors } from '../../lib/problems'
import Field from '../fields/Field'

const WAITS: [seconds: number, label: string][] = [
  [0, 'Sem espera'],
  [5, '5 segundos'],
  [10, '10 segundos'],
  [30, '30 segundos'],
  [60, '1 minuto'],
  [300, '5 minutos'],
  [3600, '1 hora'],
  [86400, '1 dia']
]

/** Marcar vários: nenhum marcado = todos. */
function Checklist({
  legend,
  empty,
  options,
  value,
  onChange
}: {
  legend: string
  empty: string
  options: { id: string; label: string }[]
  value: string[]
  onChange: (ids: string[]) => void
}): React.JSX.Element {
  const lost = value.filter((id) => !options.some((o) => o.id === id))
  const items = [...options, ...lost.map((id) => ({ id, label: 'De outro servidor ou apagado' }))]
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-ds-sm font-medium text-strong">{legend}</legend>
      <div className="flex max-h-44 flex-col overflow-y-auto rounded-lg border border-normal bg-input p-1">
        {items.map((o) => (
          <label key={o.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 text-ds-sm text-normal hover:bg-fg/5">
            <input
              type="checkbox"
              checked={value.includes(o.id)}
              onChange={() => onChange(value.includes(o.id) ? value.filter((id) => id !== o.id) : [...value, o.id])}
              className="size-4 shrink-0 accent-brand"
            />
            <span className="min-w-0 truncate">{o.label}</span>
          </label>
        ))}
        {items.length === 0 && <p className="px-2 py-2 text-ds-sm text-muted">Nada para escolher neste servidor.</p>}
      </div>
      {value.length === 0 && <p className="mt-1 text-ds-xs text-muted">{empty}</p>}
    </fieldset>
  )
}

/** Onde vale, para quem e a espera entre um uso e outro. Fechado até alguém precisar. */
export default function ConditionsFields({
  rule,
  places,
  errors,
  onChange
}: {
  rule: BotRule
  places: Places | null
  errors: FieldErrors
  onChange: (conditions: RuleConditions) => void
}): React.JSX.Element {
  const { conditions } = rule
  const used = conditions.channel_ids.length + conditions.role_ids.length + conditions.cooldown_seconds > 0
  const [open, setOpen] = useState(used)
  if (!open) {
    return (
      <Button variant="ghost" size="sm" icon={SlidersIcon} className="self-start max-sm:min-h-10" onClick={() => setOpen(true)}>
        Limitar onde, para quem e quantas vezes
      </Button>
    )
  }
  const waits = WAITS.some(([s]) => s === conditions.cooldown_seconds)
    ? WAITS
    : [...WAITS, [conditions.cooldown_seconds, `${conditions.cooldown_seconds} segundos`] as const]
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {hasConditions(rule.trigger.type) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Checklist
            legend="Só nestes canais"
            empty="Sem escolher, vale em todos."
            options={(places?.channels ?? []).map((c) => ({ id: c.id, label: `#${c.name}` }))}
            value={conditions.channel_ids}
            onChange={(channel_ids) => onChange({ ...conditions, channel_ids })}
          />
          <Checklist
            legend="Só para quem tem um destes cargos"
            empty="Sem escolher, vale para todo mundo."
            options={(places?.roles ?? []).map((r) => ({ id: r.id, label: r.name }))}
            value={conditions.role_ids}
            onChange={(role_ids) => onChange({ ...conditions, role_ids })}
          />
        </div>
      )}
      <Field
        label="Espera entre um uso e outro"
        hint="Vale para o servidor inteiro: enquanto espera, a regra não roda para ninguém."
        error={errors.cooldown_seconds}
      >
        {(ids) => (
          <select
            {...ids}
            value={conditions.cooldown_seconds}
            onChange={(e) => onChange({ ...conditions, cooldown_seconds: Number(e.target.value) })}
            className="glass-input"
          >
            {waits.map(([seconds, label]) => (
              <option key={seconds} value={seconds}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  )
}
