import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Título do detalhe aberto. Recebe o foco ao aparecer: no celular o detalhe
 * toma o lugar da lista e o foco não pode cair no começo da página.
 */
export function DetailHeading({ children }: { children: ReactNode }): React.JSX.Element {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <h2
      ref={ref}
      tabIndex={-1}
      className="focus-ring truncate rounded text-ds-lg font-semibold text-strong"
    >
      {children}
    </h2>
  )
}
