import type { PurgeTarget } from '../api/messagePurge'
import { targetLabel } from '../lib/purgeForm'

/** Lista de servidores ou conversas para "Um servidor" / "Uma DM". */
export default function PurgeTargetPicker({
  label,
  targets,
  selected,
  onSelect
}: {
  label: string
  targets: PurgeTarget[]
  selected: string | undefined
  onSelect: (id: string) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto rounded-md bg-input p-1">
      {targets.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={selected === t.id}
          onClick={() => onSelect(t.id)}
          className={`focus-ring min-h-10 cursor-pointer truncate rounded-md px-3 text-left text-ds-sm transition-colors ${
            selected === t.id ? 'bg-selected text-strong' : 'text-normal hover:bg-fg/5'
          }`}
        >
          {targetLabel(t)}
        </button>
      ))}
    </div>
  )
}
