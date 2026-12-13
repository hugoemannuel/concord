/** Opções de escolha única em botões (aria-pressed), que quebram linha no celular. */
export default function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange
}: {
  label: string
  options: { id: T; label: string }[]
  value: T | undefined
  onChange: (id: T) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`focus-ring min-h-10 cursor-pointer rounded-full border px-3 text-ds-sm transition-colors ${
            value === o.id
              ? 'border-strong bg-selected text-strong'
              : 'border-transparent bg-fg/5 text-normal hover:bg-fg/10'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
