import { useEffect, useRef, type ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../shared/ui/icons'

/**
 * Lista e detalhe: lado a lado só em telas bem largas (xl: com o trilho e a
 * barra lateral, abaixo disso o detalhe ficaria espremido); antes disso o
 * detalhe ocupa a área e ganha o "Voltar" para a lista. Ao voltar, o foco
 * volta ao item que estava aberto (`openRowId`: id do DOM dele).
 */
export function MasterDetail({
  list,
  detail,
  empty,
  openRowId,
  onBack
}: {
  list: ReactNode
  /** Null = nada aberto. */
  detail: ReactNode | null
  /** O que aparece ao lado da lista, em tela larga, sem nada aberto. */
  empty: string
  openRowId: string | null
  onBack: () => void
}): React.JSX.Element {
  useReturnFocus(openRowId)
  const open = detail !== null
  return (
    <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-start">
      <section
        className={`${open ? 'hidden xl:flex' : 'flex'} min-w-0 flex-col gap-3 xl:w-96 xl:shrink-0`}
      >
        {list}
      </section>
      {open ? (
        <section className="@container flex min-w-0 flex-1 flex-col gap-3 rounded-lg bg-surface p-4">
          <Button
            variant="ghost"
            size="md"
            icon={ArrowLeftIcon}
            onClick={onBack}
            className="self-start xl:hidden"
          >
            Voltar
          </Button>
          {detail}
        </section>
      ) : (
        <p className="hidden flex-1 rounded-lg bg-surface p-4 text-ds-sm text-muted xl:block">
          {empty}
        </p>
      )}
    </div>
  )
}

/** Fechou o detalhe: o foco volta ao item da lista que estava aberto. */
function useReturnFocus(openRowId: string | null): void {
  const last = useRef<string | null>(null)
  useEffect(() => {
    const back = last.current
    last.current = openRowId
    if (openRowId === null && back !== null) document.getElementById(back)?.focus()
  }, [openRowId])
}
