import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import { PlusIcon } from '../../../shared/ui/icons'
import { MAX_NAME, SUGGEST_HELP } from '../lib/nameVote'

interface Props {
  draft: string
  message: string | null
  busy: boolean
  onDraft(value: string): void
  onSuggest(): void
}

/** Campo de sugerir: Enter ou o botão enviam; o retorno aparece no lugar da ajuda. */
function SuggestNameField({ draft, message, busy, onDraft, onSuggest }: Props): React.JSX.Element {
  const id = useId()
  return (
    <form
      className="mt-5 flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        onSuggest()
      }}
    >
      <label htmlFor={id} className="text-ds-xs font-semibold text-muted">
        Sugerir um nome
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          value={draft}
          maxLength={MAX_NAME}
          autoComplete="off"
          placeholder="Digite um nome"
          onChange={(e) => onDraft(e.target.value)}
          className="focus-ring min-h-11 min-w-0 flex-1 rounded-lg border border-subtle bg-input px-3 text-ds-md text-normal placeholder:text-faint sm:min-h-10 sm:text-ds-sm"
        />
        <Button type="submit" variant="secondary" icon={PlusIcon} loading={busy} className="min-h-11 sm:min-h-10">
          Sugerir
        </Button>
      </div>
      <div className="flex justify-between gap-3 text-ds-xs text-muted">
        <span aria-live="polite">{message ?? SUGGEST_HELP}</span>
        <span className="shrink-0">
          {draft.length}/{MAX_NAME}
        </span>
      </div>
    </form>
  )
}

export default SuggestNameField
