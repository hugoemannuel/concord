import type { ReactNode } from 'react'

/** O nome na primeira coluna: abre o detalhe. O foco volta para ele ao fechar (useReturnFocus). */
export function ItemButton({
  item,
  onOpen,
  children
}: {
  item: string
  onOpen: (item: string) => void
  children: ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      data-apm-item={item}
      onClick={() => onOpen(item)}
      className="focus-ring min-h-10 max-w-80 cursor-pointer rounded text-left font-medium break-words whitespace-normal text-strong hover:underline sm:min-h-8"
    >
      {children}
    </button>
  )
}
