import type { ReactNode } from 'react'
import type { Term } from '../../lib/glossary'
import { nextSort, type TableSort } from '../../lib/tableSort'
import { ChevronDownIcon } from '../../../../shared/ui/icons'
import { HelpTip } from './HelpTip'

export interface Column<K extends string> {
  label: string
  /** Sem chave, a coluna não ordena. */
  sort?: K
  /** Coluna de texto: à esquerda, e a primeira ordem é de A a Z. */
  text?: boolean
  term?: Term
}

/** Tabela que rola na horizontal no celular, com a ordem no cabeçalho. */
export function SortableTable<K extends string>({
  label,
  columns,
  sort,
  onSort,
  children
}: {
  label: string
  columns: Column<K>[]
  sort: TableSort<K>
  onSort: (next: TableSort<K>) => void
  children: ReactNode
}): React.JSX.Element {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="focus-ring overflow-x-auto rounded-lg bg-surface"
    >
      <table className="w-full min-w-max text-left text-ds-sm">
        <thead className="text-muted">
          <tr>
            {columns.map((c) => (
              <HeadCell key={c.label} column={c} sort={sort} onSort={onSort} />
            ))}
          </tr>
        </thead>
        <tbody className="text-normal [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_td]:tabular-nums [&_tr]:border-t [&_tr]:border-subtle [&_tr]:hover:bg-hover">
          {children}
        </tbody>
      </table>
    </div>
  )
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

function HeadCell<K extends string>({
  column,
  sort,
  onSort
}: {
  column: Column<K>
  sort: TableSort<K>
  onSort: (next: TableSort<K>) => void
}): React.JSX.Element {
  const { label, sort: key, text = false, term } = column
  const active = key !== undefined && key === sort.key
  return (
    <th
      scope="col"
      aria-sort={active ? ARIA_SORT[sort.dir] : undefined}
      className="px-3 py-1 font-medium"
    >
      <div className={`flex items-center gap-1 ${text ? '' : 'justify-end'}`}>
        {key === undefined ? (
          label
        ) : (
          <button
            type="button"
            onClick={() => onSort(nextSort(sort, key, text))}
            className={`focus-ring inline-flex min-h-10 cursor-pointer items-center gap-1 rounded hover:text-strong ${active ? 'text-strong' : ''}`}
          >
            {label}
            <ChevronDownIcon
              size={12}
              className={`shrink-0 ${active ? '' : 'opacity-0'} ${sort.dir === 'asc' ? 'rotate-180' : ''}`}
            />
          </button>
        )}
        {term && <HelpTip term={term} about={label} />}
      </div>
    </th>
  )
}

/** Célula de número, à direita, com uma segunda linha opcional. */
export function NumberCell({
  children,
  note
}: {
  children: ReactNode
  note?: ReactNode
}): React.JSX.Element {
  return (
    <td className="text-right">
      <span className="text-strong">{children}</span>
      {note && <span className="block text-ds-xs text-muted">{note}</span>}
    </td>
  )
}
