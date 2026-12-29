import IconButton from '../../../../shared/ui/IconButton'
import { TrashIcon } from '../../../../shared/ui/icons'
import type { Bot } from '../../../bots/api/bots'
import { Toggle } from '../../../settings/components/Toggle'
import type { RuleAction, Trigger } from '../../api/rules'
import { actionLabel, canWhisper, isAnswer } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import { isMessage, type PreviewContext } from '../../lib/preview'
import type { FieldErrors } from '../../lib/problems'
import { variablesFor } from '../../lib/variables'
import MessagePreview from '../message/MessagePreview'
import ActionBody from './ActionBody'

/** Uma coisa que o bot faz, com os campos dela e a prévia da mensagem. */
export default function ActionCard({
  bot,
  action,
  trigger,
  places,
  context,
  errors,
  onChange,
  onRemove
}: {
  bot: Bot
  action: RuleAction
  trigger: Trigger
  places: Places | null
  context: PreviewContext
  errors: FieldErrors
  onChange: (action: RuleAction) => void
  /** Ausente: é a única, não dá para tirar. */
  onRemove?: () => void
}): React.JSX.Element {
  const patch = (change: Partial<RuleAction>): void => onChange({ ...action, ...change })
  return (
    <li className="flex min-w-0 flex-col gap-4 rounded-lg border border-subtle bg-fg/3 p-3 sm:p-4">
      <div className="flex min-h-10 items-center justify-between gap-2">
        <h4 className="min-w-0 text-ds-sm font-semibold text-strong">{actionLabel(action.type)}</h4>
        {onRemove && <IconButton icon={TrashIcon} variant="danger" label={`Tirar: ${actionLabel(action.type)}`} onClick={onRemove} />}
      </div>
      {errors.type && <p className="text-ds-xs text-danger">{errors.type}</p>}
      <ActionBody action={action} places={places} variables={variablesFor(trigger)} errors={errors} onChange={patch} />
      {isAnswer(action.type) && canWhisper(trigger.type) && (
        <Toggle
          title="Só quem usou vê"
          description="A resposta some quando a pessoa sai da conversa."
          checked={action.ephemeral ?? false}
          onChange={() => patch({ ephemeral: !action.ephemeral })}
        />
      )}
      {isMessage(action) && (
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-ds-xs font-medium text-muted">Como vai sair</p>
          <MessagePreview bot={bot} action={action} context={context} />
        </div>
      )}
    </li>
  )
}
