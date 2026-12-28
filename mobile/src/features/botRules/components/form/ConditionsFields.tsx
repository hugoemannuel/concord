import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { BotRule, RuleConditions } from '../../api/rules'
import { hasConditions } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import type { FieldErrors } from '../../lib/problems'
import { CheckRow } from '../../../bots/components/CheckRow'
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

interface ChecklistProps {
  legend: string
  empty: string
  options: { id: string; label: string }[]
  value: string[]
  onChange: (ids: string[]) => void
}

/** Marcar vários: nenhum marcado = todos. */
function Checklist({ legend, empty, options, value, onChange }: ChecklistProps) {
  const lost = value.filter((id) => !options.some((o) => o.id === id))
  const items = [...options, ...lost.map((id) => ({ id, label: 'De outro servidor ou apagado' }))]
  const toggle = (id: string): void => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  return (
    <View style={styles.group}>
      <Text style={styles.legend}>{legend}</Text>
      <View style={styles.box}>
        {items.map((o) => (
          <CheckRow key={o.id} label={o.label} checked={value.includes(o.id)} onToggle={() => toggle(o.id)} />
        ))}
        {items.length === 0 ? <Text style={styles.none}>Nada para escolher neste servidor.</Text> : null}
      </View>
      {value.length === 0 ? <Text style={styles.hint}>{empty}</Text> : null}
    </View>
  )
}

interface ConditionsFieldsProps {
  rule: BotRule
  places: Places | null
  errors: FieldErrors
  onChange: (conditions: RuleConditions) => void
}

/** Onde vale e para quem. */
function WhereAndWho({ conditions, places, onChange }: { conditions: RuleConditions; places: Places | null; onChange: ConditionsFieldsProps['onChange'] }) {
  return (
    <>
      <Checklist legend="Só nestes canais" empty="Sem escolher, vale em todos." options={(places?.channels ?? []).map((c) => ({ id: c.id, label: `#${c.name}` }))} value={conditions.channel_ids} onChange={(channel_ids) => onChange({ ...conditions, channel_ids })} />
      <Checklist legend="Só para quem tem um destes cargos" empty="Sem escolher, vale para todo mundo." options={(places?.roles ?? []).map((r) => ({ id: r.id, label: r.name }))} value={conditions.role_ids} onChange={(role_ids) => onChange({ ...conditions, role_ids })} />
    </>
  )
}

/** Onde vale, para quem e a espera entre um uso e outro. Fechado até alguém precisar. */
export function ConditionsFields({ rule, places, errors, onChange }: ConditionsFieldsProps) {
  const { conditions } = rule
  const [open, setOpen] = useState(() => conditions.channel_ids.length + conditions.role_ids.length + conditions.cooldown_seconds > 0)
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
  fields: { gap: spacing.lg },
  group: { gap: spacing.xs },
  legend: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  box: { paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  none: { paddingVertical: spacing.md, color: colors.textMuted, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
