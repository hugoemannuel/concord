import type { ReactNode } from 'react'

/** Uma opção da barra de baixo (proporção, cor, espessura), com alvo de toque de 40 px. */
function Choice({
  label,
  selected,
  onSelect,
  children
}: {
  label: string
  selected: boolean
  onSelect: () => void
  children: ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={selected}
      onClick={onSelect}
      className={`focus-ring flex h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-md px-2 text-ds-sm font-medium transition-colors ${
        selected ? 'bg-fg/25 text-strong' : 'text-secondary hover:bg-fg/10'
      }`}
    >
      {children}
    </button>
  )
}

export default Choice
