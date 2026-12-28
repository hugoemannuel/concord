import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { SlidersIcon } from '../../../../shared/ui/icons'
import { Toggle } from '../../../settings/components/Toggle'
import type { BotRule, RuleConditions } from '../../api/rules'
import { hasConditions } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import type { FieldErrors } from '../../lib/problems'
import Checklist from '../fields/Checklist'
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
  const used =
    conditions.channel_ids.length + conditions.role_ids.length + conditions.cooldown_seconds > 0 || Boolean(conditions.managers_only)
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
        <Toggle
          title="Só quem gerencia o servidor"
          description="Os outros recebem um aviso e a regra não roda."
          checked={conditions.managers_only ?? false}
          onChange={() => onChange({ ...conditions, managers_only: !conditions.managers_only })}
        />
      )}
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
