import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import IconButton from '../../../../shared/ui/IconButton'
import { PlusIcon, SmileyIcon, TrashIcon } from '../../../../shared/ui/icons'
import type { RuleButton, RuleRow } from '../../api/rules'
import { newButtonId } from '../../lib/draft'
import { addButton, buttonsOf, MAX_BUTTONS, rowsOf } from '../../lib/buttons'
import type { FieldErrors } from '../../lib/problems'
import EmojiPanel from '../fields/EmojiPanel'
import TextField from '../fields/TextField'
import Field from '../fields/Field'

const STYLES: { style: RuleButton['style']; name: string; color: string }[] = [
  { style: 1, name: 'Principal', color: 'bg-brand' },
  { style: 2, name: 'Neutro', color: 'bg-fg/20' },
  { style: 3, name: 'Verde', color: 'bg-success-strong' },
  { style: 4, name: 'Vermelho', color: 'bg-danger-strong' }
]

const LINK = 5

/** A cor do tema, neutra, verde ou vermelha. */
function StylePicker({ value, onPick }: { value: number; onPick: (style: RuleButton['style']) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="Cor do botão" className="flex flex-wrap gap-2">
      {STYLES.map(({ style, name, color }) => (
        <button
          key={style}
          type="button"
          aria-label={name}
          aria-pressed={value === style}
          title={name}
          onClick={() => onPick(style)}
          className={`focus-ring size-10 cursor-pointer rounded-lg border-2 ${color} ${
            value === style ? 'border-strong ring-2 ring-brand' : 'border-transparent'
          }`}
        />
      ))}
    </div>
  )
}

/** O que acontece ao tocar: abrir um site ou disparar uma regra. */
function ButtonTarget({
  button,
  error,
  onChange
}: {
  button: RuleButton
  error?: string
  onChange: (button: RuleButton) => void
}): React.JSX.Element {
  const isLink = button.style === LINK
  const pick = (kind: string): void =>
    onChange(
      kind === 'link'
        ? { ...button, style: LINK, custom_id: undefined, url: button.url ?? 'https://' }
        : { ...button, style: 1, url: undefined, custom_id: newButtonId() }
    )
  return (
    <>
      <Field
        label="Quando tocarem nele"
        hint={isLink ? undefined : 'Depois de salvar, você escolhe o que o bot faz quando tocarem.'}
      >
        {(ids) => (
          <select {...ids} value={isLink ? 'link' : 'regra'} onChange={(e) => pick(e.target.value)} className="glass-input">
            <option value="regra">O bot faz alguma coisa</option>
            <option value="link">Abre um site</option>
          </select>
        )}
      </Field>
      {isLink ? (
        <TextField
          label="Endereço do site"
          type="url"
          inputMode="url"
          value={button.url ?? ''}
          maxLength={2048}
          error={error}
          onChange={(url) => onChange({ ...button, url })}
        />
      ) : (
        <StylePicker value={button.style} onPick={(style) => onChange({ ...button, style })} />
      )}
    </>
  )
}

function ButtonEditor({
  button,
  index,
  serverId,
  errors,
  onChange,
  onRemove
}: {
  button: RuleButton
  index: number
  serverId?: string
  errors: FieldErrors
  onChange: (button: RuleButton) => void
  onRemove: () => void
}): React.JSX.Element {
  const [picking, setPicking] = useState(false)
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-subtle bg-fg/3 p-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextField
            label={`Texto do botão ${index + 1}`}
            value={button.label ?? ''}
            maxLength={80}
            error={errors.label}
            onChange={(label) => onChange({ ...button, label })}
          />
        </div>
        <IconButton
          icon={SmileyIcon}
          size="lg"
          variant="filled"
          label={button.emoji ? 'Trocar o emoji do botão' : 'Pôr um emoji no botão'}
          aria-expanded={picking}
          onClick={() => setPicking(!picking)}
        />
        <IconButton icon={TrashIcon} size="lg" variant="danger" label={`Tirar o botão ${index + 1}`} onClick={onRemove} />
      </div>
      {button.emoji && (
        <Button variant="ghost" size="sm" className="self-start max-sm:min-h-10" onClick={() => onChange({ ...button, emoji: undefined })}>
          Tirar o emoji
        </Button>
      )}
      {picking && (
        <EmojiPanel
          mode="message"
          serverId={serverId}
          onClose={() => setPicking(false)}
          onPick={(emoji) => {
            onChange({ ...button, emoji })
            setPicking(false)
          }}
        />
      )}
      <ButtonTarget button={button} error={errors.url} onChange={onChange} />
    </li>
  )
}

/** Os botões da mensagem: texto, cor, emoji e o que cada um faz. */
export default function ButtonsBuilder({
  rows,
  serverId,
  errors,
  onChange
}: {
  rows: RuleRow[]
  serverId?: string
  /** Caminhos a partir de components: "[0].components[1].label". */
  errors: FieldErrors
  onChange: (rows: RuleRow[]) => void
}): React.JSX.Element {
  const buttons = buttonsOf(rows)
  const put = (at: number, next: RuleButton | null): void =>
    onChange(rowsOf(buttons.flatMap((b, i) => (i !== at ? [b] : next ? [next] : [])), rows))
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {buttons.map((b, i) => (
          <ButtonEditor
            key={b.button.custom_id ?? `link-${i}`}
            button={b.button}
            index={i}
            serverId={serverId}
            errors={{ label: errors[`${b.path}.label`], url: errors[`${b.path}.url`] }}
            onChange={(next) => put(i, next)}
            onRemove={() => put(i, null)}
          />
        ))}
      </ul>
      {buttons.length < MAX_BUTTONS && (
        <Button variant="secondary" size="sm" icon={PlusIcon} className="self-start max-sm:min-h-10" onClick={() => onChange(addButton(rows))}>
          Pôr um botão
        </Button>
      )}
    </div>
  )
}
