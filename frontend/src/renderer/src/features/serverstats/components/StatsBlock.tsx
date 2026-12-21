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
export function TableDetails({ summary, children }: { summary: string; children: ReactNode }): React.JSX.Element {
  return (
    <details>
      <summary className="focus-ring flex min-h-10 w-fit cursor-pointer items-center rounded px-1 text-ds-sm font-medium text-link">
        {summary}
      </summary>
      <div
        role="region"
        aria-label={summary}
        tabIndex={0}
        className="focus-ring mt-1 max-h-80 overflow-y-auto rounded-lg"
      >
        {children}
      </div>
    </details>
  )
}
