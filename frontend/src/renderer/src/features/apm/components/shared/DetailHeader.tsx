import { useEffect, useRef, type ReactNode } from 'react'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../../shared/ui/icons'

/** O topo de um detalhe. O foco vai para o título ao abrir (a lista sumiu). */
export function DetailHeader({
  back,
  title,
  mono = false,
  onBack,
  children
}: {
  /** Para onde volta ("Todas as rotas"). */
  back: string
  title: string
  mono?: boolean
  onBack: () => void
  children?: ReactNode
}): React.JSX.Element {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <Button variant="ghost" icon={ArrowLeftIcon} onClick={onBack}>
        {back}
      </Button>
      <h2
        ref={heading}
        tabIndex={-1}
        className={`focus-ring max-w-full rounded font-semibold break-words text-strong ${mono ? 'font-mono text-ds-md' : 'text-ds-lg'}`}
      >
        {title}
      </h2>
      {children}
    </div>
  )
}
