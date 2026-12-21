import { ChevronDownIcon } from '../../../shared/ui/icons'
import { ScrollTable } from '../../../shared/ui/ScrollTable'
import type { ReactNode } from 'react'

/** Um bloco da tela de estatísticas, com título. */
export function StatsBlock({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="text-ds-md font-semibold text-strong">{title}</h2>
      {children}
    </section>
  )
}

export function StatsNote({ children }: { children: ReactNode }): React.JSX.Element {
  return <p className="text-ds-sm text-muted">{children}</p>
}

/** Os mesmos números do gráfico, em tabela, para quem não vê (ou não quer) o desenho. */
export function TableDetails({
  summary,
  label,
  head,
  children
}: {
  summary: string
  label: string
  head: string[]
  children: ReactNode
}): React.JSX.Element {
  return (
    <details className="group">
      <summary className="focus-ring flex min-h-10 w-fit cursor-pointer list-none items-center gap-1 rounded text-ds-sm font-medium text-link [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon size={16} className="-rotate-90 transition-transform group-open:rotate-0 motion-reduce:transition-none" />
        {summary}
      </summary>
      <ScrollTable head={head} label={label} className="mt-1 max-h-80">
        {children}
      </ScrollTable>
    </details>
  )
}
