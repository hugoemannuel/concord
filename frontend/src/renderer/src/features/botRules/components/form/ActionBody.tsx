import type { ComponentType } from 'react'
import Button from '../../../../shared/ui/Button'
import IconButton from '../../../../shared/ui/IconButton'
import { PlusIcon, TrashIcon } from '../../../../shared/ui/icons'
import type { RuleAction } from '../../api/rules'
import type { Places } from '../../lib/places'
import type { FieldErrors } from '../../lib/problems'
import type { Variable } from '../../lib/variables'
import Checklist from '../fields/Checklist'
import EmojiField from '../fields/EmojiField'
import PlaceSelect from '../fields/PlaceSelect'
import TemplateField from '../fields/TemplateField'
import MessageEditor from '../message/MessageEditor'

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

function Message({ action, places, variables, errors, onChange }: BodyProps): React.JSX.Element {
  return <MessageEditor action={action} variables={variables} serverId={places?.serverId} errors={errors} onChange={onChange} />
}

function ChannelMessage(props: BodyProps): React.JSX.Element {
  const { action, places, errors, onChange } = props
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
      <Message {...props} />
    </>
  )
}

function OpenTicket(props: BodyProps): React.JSX.Element {
  const { action, places, onChange } = props
  return (
    <>
      <Checklist
        legend="Quem atende, além de quem abriu"
        empty="Sem escolher, atende quem modera o servidor."
        options={(places?.roles ?? []).map((r) => ({ id: r.id, label: r.name }))}
        value={action.role_ids ?? []}
        onChange={(role_ids) => onChange({ role_ids })}
      />
      <Message {...props} />
    </>
  )
}

function CloseTicket(): React.JSX.Element {
  return <p className="text-ds-sm text-muted">O canal do ticket é apagado com as mensagens dele. Não dá para desfazer.</p>
}

function Reaction({ action, places, errors, onChange }: BodyProps): React.JSX.Element {
  return (
    <EmojiField
      label="Emoji"
      value={action.emoji ?? ''}
      serverId={places?.serverId}
      error={errors.emoji}
      onChange={(emoji) => onChange({ emoji })}
    />
  )
}

function RoleChoice({ action, places, errors, onChange }: BodyProps): React.JSX.Element {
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
}

// Ação nova com campos = uma linha aqui.
const BODIES: Partial<Record<RuleAction['type'], ComponentType<BodyProps>>> = {
  reply: Message,
  dm: Message,
  send_message: ChannelMessage,
  random_reply: Phrases,
  react: Reaction,
  add_role: RoleChoice,
  remove_role: RoleChoice,
  toggle_role: RoleChoice,
  open_ticket: OpenTicket,
  close_ticket: CloseTicket
}

/** Os campos de cada ação (nada, se ela não tem). */
export default function ActionBody(props: BodyProps): React.JSX.Element | null {
  const Body = BODIES[props.action.type]
  return Body ? <Body {...props} /> : null
}
