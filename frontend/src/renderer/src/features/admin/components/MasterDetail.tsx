import type { ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../shared/ui/icons'

/**
 * Lista e detalhe: em tela larga lado a lado; no celular o detalhe ocupa a
 * tela e ganha o "Voltar" para a lista.
 */
export function MasterDetail({
  list,
  detail,
  empty,
  onBack
}: {
  list: ReactNode
  /** Null = nada aberto. */
  detail: ReactNode | null
  /** O que aparece ao lado da lista, em tela larga, sem nada aberto. */
  empty: string
  onBack: () => void
}): React.JSX.Element {
  const open = detail !== null
  return (
    <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
      <section
        className={`${open ? 'hidden lg:flex' : 'flex'} min-w-0 flex-col gap-3 lg:w-96 lg:shrink-0`}
      >
        {list}
      </section>
      {open ? (
        <section className="flex min-w-0 flex-1 flex-col gap-3 rounded-lg bg-surface p-4">
          <Button
            variant="ghost"
            size="sm"
            icon={ArrowLeftIcon}
            onClick={onBack}
            className="self-start lg:hidden"
          >
            Voltar
          </Button>
          {detail}
        </section>
      ) : (
        <p className="hidden flex-1 rounded-lg bg-surface p-4 text-ds-sm text-muted lg:block">
          {empty}
        </p>
      )}
    </div>
  )
}
