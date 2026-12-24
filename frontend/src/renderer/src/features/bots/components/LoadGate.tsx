import type { ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import type { Loaded } from '../hooks/useLoad'

/** Carregando, falhou (com "Tentar de novo") ou o conteúdo. */
export default function LoadGate<T>({
  state,
  failedText,
  skeleton = <PersonListSkeleton count={2} actions={0} />,
  children
}: {
  state: Pick<Loaded<T>, 'data' | 'failed' | 'reload'>
  failedText: string
  skeleton?: ReactNode
  children: (data: T) => ReactNode
}): React.JSX.Element {
  if (state.data !== null) return <>{children(state.data)}</>
  if (!state.failed) return <>{skeleton}</>
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p className="text-ds-sm text-muted">{failedText}</p>
      <Button variant="ghost" size="sm" onClick={state.reload}>
        Tentar de novo
      </Button>
    </div>
  )
}
