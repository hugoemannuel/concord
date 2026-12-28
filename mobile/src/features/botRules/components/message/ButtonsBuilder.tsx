import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import type { RuleButton, RuleRow } from '../../api/rules'
import { addButton, buttonsOf, MAX_BUTTONS, rowsOf } from '../../lib/buttons'
import { emojiWord } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import { ButtonEditor } from './ButtonEditor'
import { EditRow } from './EditRow'

interface ButtonsBuilderProps {
  rows: RuleRow[]
  serverId?: string
  /** Caminhos a partir de components: "[0].components[1].label". */
  errors: FieldErrors
  onChange: (rows: RuleRow[]) => void
}

const titleOf = ({ label, emoji }: RuleButton, index: number): string => label || (emoji ? emojiWord(emoji) : `Botão ${index + 1}`)

/** Os botões da mensagem: cada um se edita numa folha. */
export function ButtonsBuilder({ rows, serverId, errors, onChange }: ButtonsBuilderProps) {
  const [open, setOpen] = useState<number | null>(null)
  const buttons = buttonsOf(rows).map((b) => ({ ...b, errors: { label: errors[`${b.path}.label`], url: errors[`${b.path}.url`] } }))
  const put = (at: number, next: RuleButton | null): void => {
    const changed = buttons.map((b, i) => (i === at ? next : b.button)).filter((b) => b !== null)
    onChange(rowsOf(changed, rows))
  }
  const add = (): void => {
    onChange(addButton(rows))
    setOpen(buttons.length)
  }
  const editing = open === null ? undefined : buttons[open]
  return (
    <>
      {buttons.map((b, i) => (
        <EditRow key={i} kind="Botão" title={titleOf(b.button, i)} error={b.errors.label ?? b.errors.url} onPress={() => setOpen(i)} />
      ))}
      {buttons.length < MAX_BUTTONS ? <Button title="Pôr um botão" variant="secondary" onPress={add} /> : null}
      {open !== null && editing ? (
        <ButtonEditor
          button={editing.button}
          index={open}
          serverId={serverId}
          errors={editing.errors}
          onChange={(next) => put(open, next)}
          onRemove={() => {
            setOpen(null)
            put(open, null)
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  )
}
