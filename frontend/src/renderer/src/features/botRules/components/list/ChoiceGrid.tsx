/** Escolhas grandes, uma por toque: o gatilho, a ação ou o modelo. */
export default function ChoiceGrid<T extends string>({
  label,
  options,
  onPick
}: {
  label: string
  options: { id: T; title: string; hint: string }[]
  onPick: (id: T) => void
}): React.JSX.Element {
  return (
    <ul aria-label={label} className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <li key={o.id} className="flex">
          <button
            type="button"
            onClick={() => onPick(o.id)}
            className="focus-ring flex min-h-14 w-full cursor-pointer flex-col justify-center rounded-lg border border-subtle bg-fg/5 px-3 py-2 text-left transition-colors hover:bg-fg/10"
          >
            <span className="text-ds-sm font-medium text-strong">{o.title}</span>
            <span className="text-ds-xs text-muted">{o.hint}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
