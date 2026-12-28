import { CheckIcon } from '../../../../shared/ui/icons'
import { STARTERS } from '../../../appearance/lib/starters'

const NO_STARTER = { id: '', label: 'Nenhum' }

/** Os fundos prontos do app. */
export default function StarterPicker({ value, onChange }: { value: string; onChange: (starter: string) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="Ponto de partida do fundo" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {[NO_STARTER, ...STARTERS].map((starter) => (
        <button
          key={starter.id}
          type="button"
          aria-pressed={value === starter.id}
          onClick={() => onChange(starter.id)}
          className={`focus-ring flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-ds-sm text-strong transition-colors hover:bg-fg/10 ${
            value === starter.id ? 'border-brand bg-fg/10 ring-1 ring-brand' : 'border-subtle bg-fg/5'
          }`}
        >
          <span className="min-w-0 truncate">{starter.label}</span>
          {value === starter.id && <CheckIcon size={16} className="shrink-0" />}
        </button>
      ))}
    </div>
  )
}
