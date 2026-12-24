import { useId, type ReactNode } from 'react'

/** Um bloco das telas de bots: título, explicação e o conteúdo. */
export default function Panel({
  title,
  hint,
  tone = 'border-subtle bg-surface',
  children
}: {
  title: string
  hint?: ReactNode
  tone?: string
  children?: ReactNode
}): React.JSX.Element {
  const id = useId()
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col gap-3 rounded-xl border p-4 ${tone}`}>
      <div>
        <h2 id={id} className="text-ds-md font-semibold text-strong">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-ds-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  )
}
