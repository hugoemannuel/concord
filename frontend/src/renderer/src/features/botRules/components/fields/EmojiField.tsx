import { useState } from 'react'
import { SmileyIcon } from '../../../../shared/ui/icons'
import ReactionEmoji from '../../../emojis/components/ReactionEmoji'
import { emojiWord } from '../../lib/phrase'
import EmojiPanel from './EmojiPanel'
import Field from './Field'

/** Um emoji só (o da reação): o botão mostra o escolhido e abre o seletor. */
export default function EmojiField({
  label,
  value,
  serverId,
  error,
  onChange
}: {
  label: string
  value: string
  serverId?: string
  error?: string
  onChange: (emoji: string) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Field label={label} error={error}>
      {(ids) => (
        <>
          <button
            type="button"
            {...ids}
            aria-label={`${label}: ${value ? emojiWord(value) : 'nenhum'}. Trocar`}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="focus-ring flex min-h-11 w-fit cursor-pointer items-center gap-3 rounded-lg border border-normal bg-input px-4 text-ds-lg text-normal hover:border-strong"
          >
            {value ? <ReactionEmoji emoji={value} /> : <SmileyIcon size={20} />}
            <span className="text-ds-sm text-muted">Trocar</span>
          </button>
          {open && (
            <EmojiPanel
              mode="reaction"
              serverId={serverId}
              onClose={() => setOpen(false)}
              onPick={(emoji) => {
                onChange(emoji)
                setOpen(false)
              }}
            />
          )}
        </>
      )}
    </Field>
  )
}
