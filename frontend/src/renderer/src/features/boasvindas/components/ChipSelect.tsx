import type { ReactNode } from 'react'
import CloseButton from '../../../shared/ui/CloseButton'

export interface ChipItem {
  id: string
  name: string
  icon?: ReactNode
  /** Por que este item não vale mais (fica em vermelho, com o motivo embaixo). */
  problem?: string
}

/** Os escolhidos em pílulas e uma lista para pôr mais (cargos e canais). */
export default function ChipSelect({
  label,
  placeholder,
  chosen,
  options,
  max,
  onAdd,
  onRemove
}: {
  label: string
  placeholder: string
  chosen: ChipItem[]
  options: ChipItem[]
  max: number
  onAdd: (id: string) => void
  onRemove: (id: string) => void
}): React.JSX.Element {
  const left = options.filter((o) => !chosen.some((c) => c.id === o.id))
  const problems = chosen.filter((c) => c.problem)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {chosen.length > 0 && (
        <ul aria-label={label} className="flex flex-wrap gap-1.5">
          {chosen.map((c) => (
            <li
              key={c.id}
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full border py-0.5 pl-2.5 pr-1 text-ds-xs ${
                c.problem ? 'border-danger/50 bg-danger/10 text-danger' : 'border-normal bg-fg/5 text-normal'
              }`}
            >
              {c.icon}
              <span className="truncate">{c.name}</span>
              <CloseButton size="xs" label={`Tirar ${c.name}`} onClick={() => onRemove(c.id)} />
            </li>
          ))}
        </ul>
      )}
      {problems.map((c) => (
        <p key={c.id} className="text-ds-xs text-danger">
          {c.name}: {c.problem}
        </p>
      ))}
      {chosen.length < max && left.length > 0 && (
        <select aria-label={label} className="glass-input" value="" onChange={(e) => e.target.value && onAdd(e.target.value)}>
          <option value="">{placeholder}</option>
          {left.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
