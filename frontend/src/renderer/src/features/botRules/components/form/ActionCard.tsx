import Button from '../../../../shared/ui/Button'
import IconButton from '../../../../shared/ui/IconButton'
import { PlusIcon, TrashIcon } from '../../../../shared/ui/icons'
import type { Bot } from '../../../bots/api/bots'
import { Toggle } from '../../../settings/components/Toggle'
import type { RuleAction, Trigger } from '../../api/rules'
import { actionLabel, canWhisper, isAnswer } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import { isMessage, type PreviewContext } from '../../lib/preview'
import type { FieldErrors } from '../../lib/problems'
import { variablesFor, type Variable } from '../../lib/variables'
import Checklist from '../fields/Checklist'
import EmojiField from '../fields/EmojiField'
import PlaceSelect from '../fields/PlaceSelect'
import TemplateField from '../fields/TemplateField'
import MessageEditor from '../message/MessageEditor'
import MessagePreview from '../message/MessagePreview'

const MAX_PHRASES = 25

interface BodyProps {
  action: RuleAction
  places: Places | null
  variables: Variable[]
  errors: FieldErrors
  onChange: (patch: Partial<RuleAction>) => void
}

/** As frases do sorteio, uma por campo. */
function Phrases({ action, places, variables, errors, onChange }: BodyProps): React.JSX.Element {
  const options = action.options ?? []
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {options.map((text, i) => (
        <div key={i} className="flex min-w-0 items-start gap-2">
          <div className="min-w-0 flex-1">
            <TemplateField
              label={`Frase ${i + 1}`}
              multiline={false}
              value={text}
              maxLength={2000}
              variables={variables}
              serverId={places?.serverId}
              error={errors[`options[${i}]`]}
              onChange={(next) => onChange({ options: options.map((o, n) => (n === i ? next : o)) })}
            />
          </div>
          {options.length > 1 && (
            <IconButton
              icon={TrashIcon}
              size="lg"
              variant="danger"
              label={`Tirar a frase ${i + 1}`}
              className="mt-6.5"
              onClick={() => onChange({ options: options.filter((_, n) => n !== i) })}
            />
          )}
        </div>
      ))}
      {options.length < MAX_PHRASES && (
        <Button
          variant="ghost"
          size="sm"
          icon={PlusIcon}
          className="self-start max-sm:min-h-10"
          onClick={() => onChange({ options: [...options, ''] })}
        >
          Pôr outra frase
        </Button>
      )}
    </div>
  )
}

function ActionBody(props: BodyProps): React.JSX.Element | null {
  const { action, places, variables, errors, onChange } = props
  switch (action.type) {
    case 'send_message':
      return (
        <>
          <PlaceSelect
            label="Canal"
            kind="channel"
            options={places?.channels ?? []}
            value={action.channel_id ?? ''}
            error={errors.channel_id}
            onChange={(channel_id) => onChange({ channel_id })}
          />
          <MessageEditor action={action} variables={variables} serverId={places?.serverId} errors={errors} onChange={onChange} />
        </>
      )
    case 'reply':
    case 'dm':
      return <MessageEditor action={action} variables={variables} serverId={places?.serverId} errors={errors} onChange={onChange} />
    case 'open_ticket':
      return (
        <>
          <Checklist
            legend="Quem atende, além de quem abriu"
            empty="Sem escolher, atende quem modera o servidor."
            options={(places?.roles ?? []).map((r) => ({ id: r.id, label: r.name }))}
            value={action.role_ids ?? []}
            onChange={(role_ids) => onChange({ role_ids })}
          />
          <MessageEditor action={action} variables={variables} serverId={places?.serverId} errors={errors} onChange={onChange} />
        </>
      )
    case 'close_ticket':
      return <p className="text-ds-sm text-muted">O canal do ticket é apagado com as mensagens dele. Não dá para desfazer.</p>
    case 'random_reply':
      return <Phrases {...props} />
    case 'react':
      return (
        <EmojiField
          label="Emoji"
          value={action.emoji ?? ''}
          serverId={places?.serverId}
          error={errors.emoji}
          onChange={(emoji) => onChange({ emoji })}
        />
      )
    case 'add_role':
    case 'remove_role':
    case 'toggle_role':
      return (
        <PlaceSelect
          label="Cargo"
          kind="role"
          options={places?.roles ?? []}
          value={action.role_id ?? ''}
          error={errors.role_id}
          onChange={(role_id) => onChange({ role_id })}
        />
      )
    default:
      return null
  }
}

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
