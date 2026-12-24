import { useLayoutEffect, useRef, useState } from 'react'
import IconButton from '../../../../shared/ui/IconButton'
import { SmileyIcon } from '../../../../shared/ui/icons'
import { insertAt, type Variable } from '../../lib/variables'
import EmojiPanel from './EmojiPanel'
import Field from './Field'

/** As fichas: um toque põe a variável onde está o cursor. */
function VariableChips({
  variables,
  onPick
}: {
  variables: Variable[]
  onPick: (token: string) => void
}): React.JSX.Element {
  const [all, setAll] = useState(false)
  const shown = all ? variables : variables.slice(0, 4)
  return (
    <div role="group" aria-label="Colocar no texto" className="flex min-w-0 flex-wrap items-center gap-1.5">
      {shown.map((v) => (
        <button
          key={v.token}
          type="button"
          title={v.token}
          onClick={() => onPick(v.token)}
          className="focus-ring min-h-10 cursor-pointer rounded-md bg-brand/15 px-2.5 text-ds-xs font-medium text-strong transition-colors hover:bg-brand/30 sm:pointer-fine:min-h-8"
        >
          {v.label}
        </button>
      ))}
      {variables.length > shown.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="focus-ring min-h-10 cursor-pointer rounded-md px-2 text-ds-xs text-link hover:underline sm:pointer-fine:min-h-8"
        >
          Mais…
        </button>
      )}
    </div>
  )
}

/** Texto com variáveis e emoji. Uma linha ou várias. */
export default function TemplateField({
  label,
  value,
  variables,
  serverId,
  multiline = true,
  maxLength,
  placeholder,
  error,
  hint,
  onChange
}: {
  label: string
  value: string
  variables: Variable[]
  serverId?: string
  multiline?: boolean
  maxLength: number
  placeholder?: string
  error?: string
  hint?: string
  onChange: (text: string) => void
}): React.JSX.Element {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [emoji, setEmoji] = useState(false)

  // O texto novo só chega ao campo depois do render; aí o cursor vai para depois
  // do que entrou.
  useLayoutEffect(() => {
    if (caret.current === null || !ref.current) return
    ref.current.focus()
    ref.current.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  const insert = (token: string): void => {
    const start = ref.current?.selectionStart ?? value.length
    const end = ref.current?.selectionEnd ?? value.length
    const next = insertAt(value, start, end, token)
    if (next.text.length > maxLength) return
    caret.current = next.caret
    onChange(next.text)
  }

  const shared = {
    ref,
    value,
    maxLength,
    placeholder,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => onChange(e.target.value)
  }
  return (
    <Field label={label} error={error} hint={hint}>
      {(ids) => (
        <>
          <div className="relative">
            {multiline ? (
              <textarea {...shared} {...ids} rows={3} className="glass-input block resize-y pr-12" />
            ) : (
              <input {...shared} {...ids} type="text" className="glass-input pr-12" />
            )}
            <IconButton
              icon={SmileyIcon}
              label={`Emoji em ${label.toLowerCase()}`}
              aria-expanded={emoji}
              onClick={() => setEmoji(!emoji)}
              className="absolute right-1 top-0.5 sm:right-2 sm:top-1.5"
            />
          </div>
          {emoji && (
            <EmojiPanel
              mode="message"
              serverId={serverId}
              onClose={() => setEmoji(false)}
              onPick={(token) => {
                insert(token)
                setEmoji(false)
              }}
            />
          )}
          <VariableChips variables={variables} onPick={insert} />
        </>
      )}
    </Field>
  )
}
