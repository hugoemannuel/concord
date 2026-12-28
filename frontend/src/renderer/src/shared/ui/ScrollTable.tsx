/** Tabela que rola na horizontal no celular. */
export function ScrollTable({
  head,
  label,
  className = '',
  children
}: {
  head: string[]
  /** O nome da tabela: com ele, dá para focar e rolar com as setas do teclado. */
  label?: string
  /** Ex.: altura máxima, para rolar também na vertical. */
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  const region = label ? { role: 'region', 'aria-label': label, tabIndex: 0 } : {}
  return (
    <div {...region} className={`focus-ring overflow-auto rounded-lg bg-surface ${className}`}>
      <table className="w-full whitespace-nowrap text-left text-ds-sm">
        <thead className="sticky top-0 bg-surface text-muted md:whitespace-normal [&_th]:align-bottom">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-normal [&_td]:px-3 [&_td]:py-2 [&_td]:tabular-nums [&_tr]:border-t [&_tr]:border-subtle">
          {children}
        </tbody>
      </table>
    </div>
  )
}
