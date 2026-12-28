import { useId, type ReactNode } from 'react'
import type { Term } from '../../lib/glossary'
import { HelpTip } from './HelpTip'

/** Um bloco da aba, com título, explicação e o que fica à direita. */
export function Section({
  title,
  term,
  note,
  aside,
  children
}: {
  title: string
  term?: Term
  note?: string
  aside?: ReactNode
  children: ReactNode
}): React.JSX.Element {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h3 id={id} className="text-ds-md font-semibold text-strong">
              {title}
            </h3>
            {term && <HelpTip term={term} about={title} />}
          </div>
          {note && <p className="text-ds-sm text-muted">{note}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}
