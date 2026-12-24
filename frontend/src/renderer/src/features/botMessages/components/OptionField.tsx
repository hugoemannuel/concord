import { optionId } from '../../../shared/lib/suggestionNav'
import { inputMode, optionHint, pickerKind, type FieldDraft } from '../lib/commandForm'
import { describedBy } from '../lib/fieldIds'
import type { CommandOption } from '../lib/types'
import type { CommandFormControls } from '../hooks/useCommandForm'
import FieldShell from './FieldShell'

interface FieldProps {
  id: string
  option: CommandOption
  value: FieldDraft
  error?: string
  controls: CommandFormControls
}

const inputProps = ({ id, option, error }: FieldProps): React.InputHTMLAttributes<HTMLInputElement> & {
  'data-option': string
} => ({
  id,
  'data-option': option.name,
  autoComplete: 'off',
  spellCheck: option.type === 'string' && !option.choices?.length,
  'aria-required': option.required || undefined,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': describedBy(id, { error, help: optionHint(option) }),
  className: 'glass-input'
})

function TextInput(p: FieldProps): React.JSX.Element {
  const { option, value, controls } = p
  return (
    <input
      type="text"
      {...inputProps(p)}
      inputMode={inputMode(option)}
      enterKeyHint="next"
      value={value.text}
      onChange={(e) => controls.change(option, { text: e.target.value })}
      onKeyDown={(e) => controls.onTextKey(e, option)}
    />
  )
}

const PLACEHOLDER = {
  choice: 'Escolha na lista…',
  user: 'Procure uma pessoa…',
  channel: 'Procure um canal…',
  role: 'Procure um cargo…'
} as const

/** Combobox: o foco fica no campo e a lista abre por cima do formulário. */
function PickerInput(p: FieldProps): React.JSX.Element {
  const { option, value, controls } = p
  const open = controls.picker?.option.name === option.name ? controls.picker : null
  const active = open && open.highlight >= 0 ? optionId(controls.listId, open.highlight) : undefined
  return (
    <input
      type="text"
      role="combobox"
      {...inputProps(p)}
      aria-autocomplete="list"
      aria-expanded={Boolean(open?.items.length)}
      aria-controls={open?.items.length ? controls.listId : undefined}
      aria-activedescendant={active}
      placeholder={PLACEHOLDER[pickerKind(option) ?? 'choice']}
      value={value.text}
      onChange={(e) => controls.typeInPicker(option, e.target.value)}
      onFocus={() => value.value === undefined && controls.showPicker(option)}
      onClick={() => controls.showPicker(option)}
      onBlur={controls.hidePicker}
      onKeyDown={(e) => controls.onPickerKey(e, option)}
    />
  )
}

/** Sim ou não; tocar de novo no escolhido desfaz (a opção pode ficar em branco). */
function BooleanInput({ id, option, value, error, controls }: FieldProps): React.JSX.Element {
  return (
    <div
      role="group"
      aria-labelledby={`${id}-rotulo`}
      aria-describedby={describedBy(id, { error, help: optionHint(option) })}
      className="flex gap-2"
    >
      {[true, false].map((answer) => {
        const on = value.value === answer
        return (
          <button
            key={String(answer)}
            type="button"
            data-option={option.name}
            aria-pressed={on}
            onClick={() => controls.change(option, { text: '', value: on ? undefined : answer })}
            className={`focus-ring min-h-11 flex-1 cursor-pointer rounded-md border px-3 text-ds-sm font-medium transition-colors ${
              on
                ? 'border-brand bg-brand text-white'
                : 'border-normal bg-input text-normal hover:border-strong'
            }`}
          >
            {answer ? 'Sim' : 'Não'}
          </button>
        )
      })}
    </div>
  )
}

function OptionInput(p: FieldProps): React.JSX.Element {
  if (p.option.type === 'boolean') return <BooleanInput {...p} />
  return pickerKind(p.option) ? <PickerInput {...p} /> : <TextInput {...p} />
}

/** Um campo do comando: rótulo, tipo, se é obrigatório, a explicação do bot e o erro. */
export default function OptionField(p: FieldProps): React.JSX.Element {
  const { id, option, error } = p
  return (
    <FieldShell
      id={id}
      label={option.name}
      required={option.required}
      help={[option.description, optionHint(option)].filter(Boolean).join(' · ')}
      error={error}
      group={option.type === 'boolean'}
    >
      <OptionInput {...p} />
    </FieldShell>
  )
}
