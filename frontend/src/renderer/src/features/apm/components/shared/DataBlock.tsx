import type { ReactNode } from 'react'
import type { ApmData } from '../../lib/apmData'
import { formatClock } from '../../lib/apmFormat'
import Button from '../../../../shared/ui/Button'
import { AlertCircleIcon } from '../../../../shared/ui/icons'
import { Skeleton, SkeletonRegion } from '../../../../shared/ui/skeleton/Skeleton'

interface DataBlockProps<T> {
  state: ApmData<T>
  /** O que está carregando, para o leitor de tela e o aviso de erro ("as rotas"). */
  what: string
  onRetry: () => void
  /** Altura do esqueleto. */
  tall?: boolean
  children: (data: T) => ReactNode
}

/**
 * Carregando, erro ou o conteúdo. Com dado na tela ele nunca some: fica mais
 * claro enquanto o novo período chega, e a falha ao atualizar vira uma linha.
 */
export function DataBlock<T>({
  state,
  what,
  onRetry,
  tall = false,
  children
}: DataBlockProps<T>): React.JSX.Element {
  if (state.data === null) {
    if (!state.failed) return <LoadingBlock what={what} tall={tall} />
    return <LoadError text={`Não deu para carregar ${what}.`} busy={state.busy} onRetry={onRetry} />
  }
  return (
    <div className="flex min-w-0 flex-col gap-3" aria-busy={state.busy}>
      {state.failed && (
        <LoadError
          text={`Não deu para atualizar ${what}. Mostrando o que chegou às ${formatClock(new Date(state.at).toISOString())}.`}
          busy={state.busy}
          onRetry={onRetry}
        />
      )}
      <div
        className={`flex min-w-0 flex-col gap-4 transition-opacity motion-reduce:transition-none ${state.stale ? 'opacity-60' : ''}`}
      >
        {children(state.data)}
      </div>
    </div>
  )
}

function LoadingBlock({ what, tall }: { what: string; tall: boolean }): React.JSX.Element {
  return (
    <SkeletonRegion label={`Carregando ${what}…`} className="flex flex-col gap-4">
      <Skeleton className="h-24 w-full rounded-lg" />
      {tall && <Skeleton className="h-64 w-full rounded-lg" />}
    </SkeletonRegion>
  )
}

function LoadError({
  text,
  busy,
  onRetry
}: {
  text: string
  busy: boolean
  onRetry: () => void
}): React.JSX.Element {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-surface p-3">
      <p className="flex min-w-0 flex-1 basis-60 items-center gap-2 text-ds-sm text-normal">
        <AlertCircleIcon size={16} className="shrink-0 text-danger" />
        {text}
      </p>
      <Button variant="ghost" loading={busy} onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}
