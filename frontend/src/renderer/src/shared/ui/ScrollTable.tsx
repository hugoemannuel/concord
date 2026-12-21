/** Tabela que rola na horizontal no celular. */
export function ScrollTable({
  head,
  children
}: {
  head: string[]
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto rounded-lg bg-surface">
      <table className="w-full min-w-max text-left text-ds-sm">
        <thead className="text-gray-400">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-gray-200 [&_td]:px-3 [&_td]:py-2 [&_td]:tabular-nums [&_tr]:border-t [&_tr]:border-subtle">
          {children}
        </tbody>
      </table>
    </div>
  )
}
