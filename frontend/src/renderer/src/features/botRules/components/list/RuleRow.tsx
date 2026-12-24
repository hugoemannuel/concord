import { useState } from 'react'
import IconButton from '../../../../shared/ui/IconButton'
import ActionMenu, { type ActionMenuItem } from '../../../../shared/ui/ActionMenu'
import { AlertCircleIcon, MoreIcon } from '../../../../shared/ui/icons'
import Switch from '../../../../shared/ui/Switch'
import type { BotRule } from '../../api/rules'
import { triggerPhrase } from '../../lib/phrase'
import type { Places } from '../../lib/places'
import RulePhrase from './RulePhrase'

export type RuleRowAction = 'edit' | 'duplicate' | 'delete'

const MENU: ActionMenuItem<RuleRowAction>[][] = [
  [
    { action: 'edit', label: 'Editar e testar' },
    { action: 'duplicate', label: 'Duplicar' }
  ],
  [{ action: 'delete', label: 'Apagar', danger: true }]
]

/** Uma regra na lista: a frase, ligada ou não e o motivo se ela falhou. */
export default function RuleRow({
  rule,
  rules,
  places,
  busy,
  onToggle,
  onAction
}: {
  rule: BotRule
  rules: BotRule[]
  places: Places | null
  busy: boolean
  onToggle: () => void
  onAction: (action: RuleRowAction) => void
}): React.JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const name = rule.name || triggerPhrase(rule.trigger, rules)
  const error = rule.enabled ? rule.status?.last_error : null
  return (
    <li className={`flex min-w-0 flex-col gap-2 rounded-lg border bg-fg/3 p-2 ${error ? 'border-danger/50' : 'border-subtle'}`}>
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => onAction('edit')}
          className={`focus-ring flex min-h-12 min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-md px-2 py-1 text-left hover:bg-fg/5 ${
            rule.enabled ? '' : 'opacity-60'
          }`}
        >
          <RulePhrase rule={rule} rules={rules} places={places} />
          {rule.name && <span className="min-w-0 max-w-full truncate text-ds-xs text-muted">{rule.name}</span>}
        </button>
        {/* O interruptor tem 24 px de altura; a área de toque, 40. */}
        <span className="flex [&>button]:before:absolute [&>button]:before:inset-x-0 [&>button]:before:-inset-y-2 [&>button]:before:content-['']">
          <Switch checked={rule.enabled} disabled={busy} onChange={onToggle} label={`Ligar: ${name}`} />
        </span>
        <IconButton
          icon={MoreIcon}
          label={`Mais ações de ${name}`}
          aria-haspopup="menu"
          aria-expanded={anchor !== null}
          onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        />
      </div>
      {error && (
        <p className="flex min-w-0 items-start gap-2 px-2 pb-1 text-ds-xs text-danger">
          <AlertCircleIcon size={16} className="shrink-0" />
          <span className="min-w-0">Falhou da última vez: {error}</span>
        </p>
      )}
      {anchor && (
        <ActionMenu
          anchor={anchor}
          groups={MENU}
          label={`Ações de ${name}`}
          onClose={() => setAnchor(null)}
          onAction={onAction}
        />
      )}
    </li>
  )
}
