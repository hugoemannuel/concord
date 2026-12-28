/** Marcar vários: nenhum marcado = todos. */
export default function Checklist({
  legend,
  empty,
  options,
  value,
  onChange
}: {
  legend: string
  empty: string
  options: { id: string; label: string }[]
  value: string[]
  onChange: (ids: string[]) => void
}): React.JSX.Element {
  const lost = value.filter((id) => !options.some((o) => o.id === id))
  const items = [...options, ...lost.map((id) => ({ id, label: 'De outro servidor ou apagado' }))]
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-ds-sm font-medium text-strong">{legend}</legend>
      <div className="flex max-h-44 flex-col overflow-y-auto rounded-lg border border-normal bg-input p-1">
        {items.map((o) => (
          <label key={o.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 text-ds-sm text-normal hover:bg-fg/5">
            <input
              type="checkbox"
              checked={value.includes(o.id)}
              onChange={() => onChange(value.includes(o.id) ? value.filter((id) => id !== o.id) : [...value, o.id])}
              className="size-4 shrink-0 accent-brand"
            />
            <span className="min-w-0 truncate">{o.label}</span>
          </label>
        ))}
        {items.length === 0 && <p className="px-2 py-2 text-ds-sm text-muted">Nada para escolher neste servidor.</p>}
      </div>
      {value.length === 0 && <p className="mt-1 text-ds-xs text-muted">{empty}</p>}
    </fieldset>
  )
}
