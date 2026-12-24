import { useState } from 'react'
import Spinner from '../../../shared/ui/Spinner'
import { ChevronDownIcon } from '../../../shared/ui/icons'
import type { SelectView } from '../lib/componentView'
import BotSelectList from './BotSelectList'

const chosenText = (view: SelectView, selected: string[]): string =>
  view.options
    .filter((o) => selected.includes(o.value))
    .map((o) => o.label)
    .join(', ')

/** Lista de seleção de um bot: o botão mostra o que foi escolhido e abre as opções. */
export default function BotSelect({
  view,
  waiting,
  onChoose
}: {
  view: SelectView
  waiting: boolean
  onChoose: (values: string[]) => void
}): React.JSX.Element {
  const [selected, setSelected] = useState(view.initial)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const text = chosenText(view, selected)
  const confirm = (values: string[]): void => {
    setAnchor(null)
    setSelected(values)
    onChoose(values)
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        aria-busy={waiting || undefined}
        aria-label={text ? `${view.placeholder}: ${text}` : view.placeholder}
        aria-disabled={waiting || undefined}
        disabled={view.disabled}
        onClick={(e) => setAnchor(anchor || waiting ? null : e.currentTarget)}
        className="focus-ring flex min-h-10 w-full max-w-[25rem] cursor-pointer items-center gap-2 rounded-md border border-normal bg-input px-3 py-1.5 text-left text-ds-sm transition-colors hover:border-strong disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress aria-disabled:opacity-50"
      >
        <span className={`min-w-0 flex-1 truncate ${text ? 'text-strong' : 'text-muted'}`}>
          {text || view.placeholder}
        </span>
        {waiting ? <Spinner /> : <ChevronDownIcon size={16} className="shrink-0 text-muted" />}
      </button>
      {anchor && (
        <BotSelectList
          view={view}
          selected={selected}
          anchor={anchor}
          onConfirm={confirm}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  )
}
