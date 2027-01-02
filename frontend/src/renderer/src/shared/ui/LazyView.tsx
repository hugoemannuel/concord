import { Suspense, type ReactNode } from 'react'
import Spinner from './Spinner'

/** Indicador central exibido enquanto uma rota carregada sob demanda chega. */
export function PageFallback(): React.JSX.Element {
  return (
    <div role="status" className="flex h-full w-full items-center justify-center text-muted">
      <Spinner className="size-5" />
    </div>
  )
}

/** Envolve uma rota `lazy()` com o `Suspense` padrão da aplicação. */
export function LazyRoute({ children }: { children: ReactNode }): React.JSX.Element {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>
}

/** Monta e dispara o carregamento de um trecho `lazy()` apenas quando `when` é verdadeiro. */
export function LazyMount({
  when,
  children
}: {
  when: unknown
  children: ReactNode
}): React.JSX.Element | null {
  return when ? <Suspense fallback={null}>{children}</Suspense> : null
}
