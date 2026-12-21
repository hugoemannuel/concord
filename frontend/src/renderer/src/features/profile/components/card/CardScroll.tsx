import type { ReactNode } from 'react'

/**
 * O miolo do cartão: em janela baixa (ou com o teclado do celular aberto), rola.
 * `fixed`: o meu cartão, em que o menu de status abre para fora e seria cortado.
 */
export default function CardScroll({
  fixed,
  children
}: {
  fixed: boolean
  children: ReactNode
}): React.JSX.Element {
  if (fixed) return <>{children}</>
  return (
    <div className="max-h-[calc(100dvh-1.25rem)] overflow-y-auto rounded-[inherit]">{children}</div>
  )
}
