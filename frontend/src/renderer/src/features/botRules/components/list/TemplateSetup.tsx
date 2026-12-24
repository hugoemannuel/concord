import { useMemo, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { useBusy } from '../../../bots/hooks/useBusy'
import type { BotRule } from '../../api/rules'
import { newRuleId } from '../../lib/draft'
import type { Places } from '../../lib/places'
import { defaultChoice, missingFor, type RuleTemplate } from '../../lib/templates'
import PlaceSelect from '../fields/PlaceSelect'
import RulePhrase from './RulePhrase'

/** O modelo antes de entrar: as frases dele e o canal ou cargo, já escolhidos. */
export default function TemplateSetup({
  template,
  rules,
  places,
  onUse,
  onEdit,
  onClose
}: {
  template: RuleTemplate
  rules: BotRule[]
  places: Places | null
  onUse: (rules: BotRule[]) => Promise<void>
  /** Abrir a primeira regra no formulário antes de salvar. Só com modelo de uma regra. */
  onEdit: (rule: BotRule) => void
  onClose: () => void
}): React.JSX.Element {
  const [choice, setChoice] = useState(() => defaultChoice(template, places))
  const { busy, run } = useBusy()
  const missing = missingFor(template, choice)
  // Os ids nascem uma vez por escolha: tentar de novo não duplica as regras.
  const built = useMemo(
    () => template.build(choice, rules).map((r) => ({ ...r, id: newRuleId() })),
    [template, choice, rules]
  )
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-lg border border-brand bg-brand/10 p-3 sm:p-4">
      <h3 className="text-ds-md font-semibold text-strong">{template.title}</h3>
      <ul className="flex flex-col gap-2">
        {built.map((r, i) => (
          <li key={i}>
            <RulePhrase rule={r} rules={built} places={places} />
          </li>
        ))}
      </ul>
      {template.needs.includes('channel') && (
        <PlaceSelect
          label="Canal"
          kind="channel"
          options={places?.channels ?? []}
          value={choice.channelId}
          onChange={(channelId) => setChoice({ ...choice, channelId })}
        />
      )}
      {template.needs.includes('role') && (
        <PlaceSelect
          label="Cargo"
          kind="role"
          options={places?.roles ?? []}
          value={choice.roleId}
          onChange={(roleId) => setChoice({ ...choice, roleId })}
        />
      )}
      {missing && <p className="text-ds-sm text-warning">{missing}</p>}
      <div className="flex flex-wrap gap-2">
        <Button loading={busy} disabled={Boolean(missing)} onClick={() => void run(() => onUse(built))}>
          Usar este modelo
        </Button>
        {built.length === 1 && (
          <Button variant="secondary" disabled={busy || Boolean(missing)} onClick={() => onEdit({ ...built[0], id: undefined })}>
            Mudar antes
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}
