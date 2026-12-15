import type { ReactNode } from 'react'

/** Lista de campos do detalhe: rótulo em cima quando o detalhe é estreito, ao lado quando cabe (pela largura do detalhe, não da tela). */
export function DetailList({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-2 @md:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
      {children}
    </dl>
  )
}

export function DetailRow({
  label,
  children
}: {
  label: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <>
      <dt className="text-ds-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ds-sm text-normal">{children}</dd>
    </>
  )
}
