import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { BotRule, RuleConditions } from '../../api/rules'
import { hasConditions } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import type { FieldErrors } from '../../lib/problems'
import { Checklist } from '../fields/Checklist'
import { ChoiceField } from '../fields/ChoiceField'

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

interface ConditionsFieldsProps {
  rule: BotRule
  places: Places | null
  errors: FieldErrors
  onChange: (conditions: RuleConditions) => void
}

/** Algum limite já ligado: a parte vem aberta. */
const isLimited = (c: RuleConditions): boolean => c.channel_ids.length + c.role_ids.length + c.cooldown_seconds > 0 || Boolean(c.managers_only)

/** Onde vale e para quem. */
function WhereAndWho({ conditions, places, onChange }: { conditions: RuleConditions; places: Places | null; onChange: ConditionsFieldsProps['onChange'] }) {
  return (
    <>
      <SwitchRow title="Só quem gerencia o servidor" description="Os outros recebem um aviso e a regra não roda." value={conditions.managers_only ?? false} onChange={(managers_only) => onChange({ ...conditions, managers_only })} />
      <Checklist legend="Só nestes canais" empty="Sem escolher, vale em todos." options={(places?.channels ?? []).map((c) => ({ id: c.id, label: `#${c.name}` }))} value={conditions.channel_ids} onChange={(channel_ids) => onChange({ ...conditions, channel_ids })} />
      <Checklist legend="Só para quem tem um destes cargos" empty="Sem escolher, vale para todo mundo." options={(places?.roles ?? []).map((r) => ({ id: r.id, label: r.name }))} value={conditions.role_ids} onChange={(role_ids) => onChange({ ...conditions, role_ids })} />
    </>
  )
}

/** Onde vale, para quem e a espera entre um uso e outro. Fechado até alguém precisar. */
export function ConditionsFields({ rule, places, errors, onChange }: ConditionsFieldsProps) {
  const { conditions } = rule
  const [open, setOpen] = useState(() => isLimited(conditions))
  if (!open) return <Button title="Limitar onde, para quem e quantas vezes" variant="secondary" onPress={() => setOpen(true)} />
  const wait = conditions.cooldown_seconds
  const waits = WAITS.some(([s]) => s === wait) ? WAITS : [...WAITS, [wait, `${wait} segundos`] as const]
  return (
    <View style={styles.fields}>
      {hasConditions(rule.trigger.type) ? <WhereAndWho conditions={conditions} places={places} onChange={onChange} /> : null}
      <ChoiceField
        label="Espera entre um uso e outro"
        hint="Vale para o servidor inteiro: enquanto espera, a regra não roda para ninguém."
        value={String(wait)}
        options={waits.map(([seconds, label]) => ({ value: String(seconds), label }))}
        error={errors.cooldown_seconds}
        onChange={(seconds) => onChange({ ...conditions, cooldown_seconds: Number(seconds) })}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fields: { gap: spacing.lg }
})
