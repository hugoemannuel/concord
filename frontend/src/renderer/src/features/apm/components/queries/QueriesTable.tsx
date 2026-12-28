import { useState } from 'react'
import type { QueryRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import {
  DEFAULT_QUERY_SORT,
  QUERY_SORT_KEYS,
  visibleQueries,
  type QuerySortKey
} from '../../lib/queryTable'
import { parseSort, sortParam } from '../../lib/tableSort'
import { ItemButton } from '../shared/ItemButton'
import { NumberCell, SortableTable, type Column } from '../shared/SortableTable'

const columns = (share: string): Column<QuerySortKey>[] => [
  { label: 'Consulta', sort: 'consulta', text: true },
  { label: share, sort: 'tempo', term: share === 'Parte do banco' ? 'consultaTempo' : undefined },
  { label: 'Vezes', sort: 'vezes' },
  { label: 'Média', sort: 'media' },
  { label: 'Pior caso', sort: 'pior' },
  { label: 'Rotas que usam', sort: 'rotas' }
]

/** As consultas, da que mais gastou tempo para a que menos gastou. */
export function QueriesTable({
  rows,
  share = 'Parte do banco',
  onOpen
}: {
  rows: QueryRow[]
  /** O nome da coluna da fatia (do servidor inteiro ou de uma rota). */
  share?: string
  onOpen: (id: string) => void
}): React.JSX.Element {
  const [sort, setSort] = useState('')
  return (
    <QueriesGrid
      rows={visibleQueries(rows, '', sort)}
      share={share}
      sort={sort}
      onSort={setSort}
      onOpen={onOpen}
    />
  )
}

/** A mesma tabela, com a ordem guardada por quem chama. */
export function QueriesGrid({
  rows,
  share = 'Parte do banco',
  sort,
  onSort,
  onOpen
}: {
  rows: QueryRow[]
  share?: string
  sort: string
  onSort: (sort: string) => void
  onOpen: (id: string) => void
}): React.JSX.Element {
  return (
    <SortableTable
      label="Consultas ao banco"
      columns={columns(share)}
      sort={parseSort(sort, QUERY_SORT_KEYS, DEFAULT_QUERY_SORT)}
      onSort={(next) => onSort(sortParam(next))}
    >
      {rows.map((q) => (
        <tr key={q.id}>
          <td>
            <ItemButton item={q.id} onOpen={onOpen}>
              <span className="font-mono text-ds-xs">{q.name}</span>
            </ItemButton>
            <span className="block max-w-80 truncate font-mono text-ds-xs text-muted">{q.sql}</span>
            {q.repeated_requests > 0 && (
              <span className="text-ds-xs text-warning">
                Repete até {formatCount(q.max_per_request)} vezes num pedido
              </span>
            )}
          </td>
          <NumberCell note={formatDuration(q.total_ms)}>{formatPct(q.db_share_pct)}</NumberCell>
          <NumberCell>{formatCount(q.calls)}</NumberCell>
          <NumberCell>{formatDuration(q.avg_ms)}</NumberCell>
          <NumberCell>{formatDuration(q.max_ms)}</NumberCell>
          <NumberCell>{formatCount(q.route_count)}</NumberCell>
        </tr>
      ))}
    </SortableTable>
  )
}
