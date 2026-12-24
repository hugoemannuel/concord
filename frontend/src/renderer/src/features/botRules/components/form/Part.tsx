import { useId, type ReactNode } from 'react'

/** Uma parte do formulário, com título. */
export default function Part({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <h3 id={id} className="min-w-0 break-words text-ds-md font-semibold text-strong">
        {title}
      </h3>
      {children}
    </section>
  )
}
