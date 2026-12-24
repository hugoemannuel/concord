import Button from '../../../../shared/ui/Button'
import IconButton from '../../../../shared/ui/IconButton'
import { PlusIcon, TrashIcon } from '../../../../shared/ui/icons'
import type { CommandOption, OptionType } from '../../../botMessages/lib/types'
import type { Trigger } from '../../api/rules'
import { commandName } from '../../lib/draft'
import { joinWords } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import Field from '../fields/Field'
import TextField from '../fields/TextField'

const TYPES: { type: OptionType; label: string }[] = [
  { type: 'string', label: 'Um texto' },
  { type: 'integer', label: 'Um número' },
  { type: 'user', label: 'Uma pessoa' },
  { type: 'channel', label: 'Um canal' },
  { type: 'role', label: 'Um cargo' },
  { type: 'boolean', label: 'Sim ou não' },
  { type: 'number', label: 'Um número com vírgula' }
]
const MAX_OPTIONS = 25

function OptionEditor({
  option,
  index,
  errors,
  onChange,
  onRemove
}: {
  option: CommandOption
  index: number
  errors: FieldErrors
  onChange: (option: CommandOption) => void
  onRemove: () => void
}): React.JSX.Element {
  const at = `options[${index}]`
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-subtle bg-fg/3 p-3">
      <div className="flex items-end gap-2">
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Nome"
            value={option.name}
            maxLength={32}
            placeholder="ex.: premio"
            error={errors[`${at}.name`]}
            onChange={(name) => onChange({ ...option, name: commandName(name) })}
          />
          <Field label="A pessoa informa">
            {(ids) => (
              <select
                {...ids}
                value={option.type}
                // Escolhas, mínimo e máximo são do tipo antigo.
                onChange={(e) =>
                  onChange({
                    name: option.name,
                    description: option.description,
                    required: option.required,
                    type: e.target.value as OptionType
                  })
                }
                className="glass-input"
              >
                {TYPES.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <IconButton icon={TrashIcon} size="lg" variant="danger" label={`Tirar a pergunta ${index + 1}`} onClick={onRemove} />
      </div>
      <TextField
        label="Explicação"
        value={option.description}
        maxLength={100}
        placeholder="ex.: O que a pessoa ganha"
        error={errors[`${at}.description`]}
        onChange={(description) => onChange({ ...option, description })}
      />
      {option.choices?.length ? (
        <p className="min-w-0 break-words text-ds-xs text-muted">
          A pessoa escolhe entre: {joinWords(option.choices.map((c) => c.name), 'ou')}.
        </p>
      ) : null}
      <label className="flex min-h-10 cursor-pointer items-center gap-2 text-ds-sm text-normal">
        <input
          type="checkbox"
          checked={option.required ?? false}
          onChange={(e) => onChange({ ...option, required: e.target.checked })}
          className="size-4 accent-brand"
        />
        É obrigatório preencher
      </label>
    </li>
  )
}

/** /nome, o que ele faz e o que ele pergunta. */
export default function CommandFields({
  trigger,
  errors,
  onChange
}: {
  trigger: Trigger
  errors: FieldErrors
  onChange: (trigger: Trigger) => void
}): React.JSX.Element {
  const options = trigger.options ?? []
  const setOptions = (next: CommandOption[]): void => onChange({ ...trigger, options: next })
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Comando"
          value={trigger.name ? `/${trigger.name}` : ''}
          maxLength={33}
          placeholder="/regras"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          error={errors.name}
          onChange={(name) => onChange({ ...trigger, name: commandName(name) })}
        />
        <TextField
          label="O que ele faz"
          value={trigger.description ?? ''}
          maxLength={100}
          placeholder="ex.: Mostra as regras"
          hint="Aparece no menu de quem digita a barra."
          error={errors.description}
          onChange={(description) => onChange({ ...trigger, description })}
        />
      </div>
      {options.length > 0 && (
        <ul aria-label="O que o comando pergunta" className="flex flex-col gap-3">
          {options.map((o, i) => (
            <OptionEditor
              key={i}
              option={o}
              index={i}
              errors={errors}
              onChange={(next) => setOptions(options.map((old, n) => (n === i ? next : old)))}
              onRemove={() => setOptions(options.filter((_, n) => n !== i))}
            />
          ))}
        </ul>
      )}
      {options.length < MAX_OPTIONS && (
        <Button
          variant="ghost"
          size="sm"
          icon={PlusIcon}
          className="self-start max-sm:min-h-10"
          onClick={() => setOptions([...options, { name: '', description: '', type: 'string' }])}
        >
          Perguntar algo a quem usa
        </Button>
      )}
    </div>
  )
}
