export { ScrollTable } from '../../../shared/ui/ScrollTable'

/** Uma seção do painel de observabilidade. */
export function Panel({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="text-ds-md font-semibold text-strong">{title}</h2>
      {children}
    </section>
  )
}

export function Empty({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="text-ds-sm text-gray-400">{children}</p>
}
