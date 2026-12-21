import type { ReactNode } from 'react'
import IconButton from '../../../shared/ui/IconButton'
import { ChevronDownIcon, ChevronUpIcon, TrashIcon } from '../../../shared/ui/icons'

/** Subir, descer e apagar: os controles de cada regra e de cada pergunta. */
export function RowControls({
  name,
  index,
  total,
  onMove,
  onRemove
}: {
  /** "a regra 2", para o rótulo de cada botão. */
  name: string
  index: number
  total: number
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center">
      <IconButton icon={ChevronUpIcon} label={`Subir ${name}`} disabled={index === 0} onClick={() => onMove(-1)} />
      <IconButton icon={ChevronDownIcon} label={`Descer ${name}`} disabled={index === total - 1} onClick={() => onMove(1)} />
      <IconButton icon={TrashIcon} label={`Apagar ${name}`} variant="danger" onClick={onRemove} />
    </div>
  )
}

/** Quantos já há e quantos cabem, ao lado do botão de adicionar. */
export function AddRow({ count, max, children }: { count: number; max: number; children: ReactNode }): React.JSX.Element {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {children}
      <span className="text-ds-xs tabular-nums text-muted">
        {count} de {max}
      </span>
    </div>
  )
}
