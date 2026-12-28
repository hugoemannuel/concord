/** Escolhas rápidas em cima de uma tabela; clicar na ligada desliga. */
export function FilterChips({
  label,
  options,
  value,
  onChange
}: {
  label: string
  options: { id: string; label: string; count?: number }[]
  value: string
  onChange: (id: string) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? '' : o.id)}
            className={`focus-ring min-h-10 cursor-pointer rounded-md px-3 text-ds-sm font-medium transition-colors sm:min-h-8 ${
              on ? 'bg-brand text-white' : 'bg-fg/10 text-normal hover:bg-fg/15'
            }`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`ml-1.5 tabular-nums ${on ? '' : 'text-muted'}`}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
