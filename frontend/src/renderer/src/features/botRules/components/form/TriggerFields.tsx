import Button from '../../../../shared/ui/Button'
import type { BotRule, MatchKind, Trigger } from '../../api/rules'
import { buttonName, buttonsIn } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import EmojiField from '../fields/EmojiField'
import Field from '../fields/Field'
import TextField from '../fields/TextField'
import CommandFields from './CommandFields'
import ScheduleFields from './ScheduleFields'

interface TriggerProps {
  trigger: Trigger
  /** As outras regras: de onde vêm os botões. */
  rules: BotRule[]
  serverId?: string
  errors: FieldErrors
  onChange: (trigger: Trigger) => void
}

const MATCHES: { id: MatchKind; label: string }[] = [
  { id: 'contains', label: 'Tiver esta palavra ou frase' },
  { id: 'equals', label: 'For exatamente isto' },
  { id: 'starts_with', label: 'Começar com isto' }
]

function MessageFields({ trigger, errors, onChange }: TriggerProps): React.JSX.Element {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Quando a mensagem">
        {(ids) => (
          <select
            {...ids}
            value={trigger.match}
            onChange={(e) => onChange({ ...trigger, match: e.target.value as MatchKind })}
            className="glass-input"
          >
            {MATCHES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <TextField
        label="Palavra ou frase"
        value={trigger.text ?? ''}
        maxLength={200}
        placeholder="ex.: bom dia"
        hint="Maiúsculas e acentos não fazem diferença."
        error={errors.text}
        onChange={(text) => onChange({ ...trigger, text })}
      />
    </div>
  )
}

function ButtonField({ trigger, rules, errors, onChange }: TriggerProps): React.JSX.Element {
  const buttons = buttonsIn(rules)
  const known = buttons.some((b) => b.custom_id === trigger.custom_id)
  if (buttons.length === 0) {
    return (
      <p className="rounded-lg bg-warning/10 px-3 py-2 text-ds-sm text-warning">
        O bot ainda não tem botões. Crie antes uma regra que mande uma mensagem e ponha um botão nela.
      </p>
    )
  }
  return (
    <Field label="Botão" error={errors.custom_id}>
      {(ids) => (
        <select
          {...ids}
          value={trigger.custom_id}
          onChange={(e) => onChange({ ...trigger, custom_id: e.target.value })}
          className="glass-input"
        >
          {!known && <option value={trigger.custom_id}>{trigger.custom_id ? 'Um botão que não existe mais' : 'Escolha um botão'}</option>}
          {buttons.map((b) => (
            <option key={b.custom_id} value={b.custom_id}>
              {buttonName(rules, b.custom_id)}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

/** Os detalhes do gatilho; os que não têm detalhe não mostram nada. */
export default function TriggerFields(props: TriggerProps): React.JSX.Element | null {
  const { trigger, serverId, errors, onChange } = props
  switch (trigger.type) {
    case 'command':
      return <CommandFields trigger={trigger} errors={errors} onChange={onChange} />
    case 'message':
      return <MessageFields {...props} />
    case 'button':
      return <ButtonField {...props} />
    case 'schedule':
      return <ScheduleFields trigger={trigger} errors={errors} onChange={onChange} />
    case 'reaction':
      return (
        <>
          <EmojiField
            label="Emoji"
            value={trigger.emoji ?? ''}
            serverId={serverId}
            error={errors.emoji}
            onChange={(emoji) => onChange({ ...trigger, emoji })}
          />
          {trigger.message_id && (
            <div className="flex flex-wrap items-center gap-2 text-ds-sm text-muted">
              <span className="min-w-0">Vale só numa mensagem escolhida por quem escreveu a regra.</span>
              <Button variant="ghost" size="sm" className="max-sm:min-h-10" onClick={() => onChange({ ...trigger, message_id: undefined })}>
                Valer em todas
              </Button>
            </div>
          )}
        </>
      )
    default:
      return null
  }
}
