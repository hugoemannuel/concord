import type { EndpointRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct, formatRate } from '../../lib/apmFormat'
import {
  DEFAULT_ROUTE_SORT,
  methodOf,
  pathOf,
  ROUTE_SORT_KEYS,
  type RouteSortKey
} from '../../lib/routeFilters'
import { parseSort, sortParam } from '../../lib/tableSort'
import { ItemButton } from '../shared/ItemButton'
import { NumberCell, SortableTable, type Column } from '../shared/SortableTable'
import { Trend } from '../shared/Trend'
import { LevelBars } from './LevelBars'
import { RouteBadges } from './RouteBadges'

const COLUMNS: Column<RouteSortKey>[] = [
  { label: 'Rota', sort: 'rota', text: true },
  { label: 'Agonia', sort: 'agonia', term: 'agonia' },
  { label: 'Pedidos', sort: 'pedidos', term: 'pedidos' },
  { label: 'Metade em até', sort: 'p50', term: 'p50' },
  { label: '95% em até', sort: 'p95', term: 'p95' },
  { label: 'Com falha', sort: 'falhas', term: 'falhas' },
  { label: 'Tempo total', sort: 'tempo', term: 'tempoTotal' }
]

export function RoutesTable({
  rows,
  sort,
  onSort,
  onOpen
}: {
  rows: EndpointRow[]
  sort: string
  onSort: (sort: string) => void
  onOpen: (route: string) => void
}): React.JSX.Element {
  return (
    <SortableTable
      label="Rotas do servidor"
      columns={COLUMNS}
      sort={parseSort(sort, ROUTE_SORT_KEYS, DEFAULT_ROUTE_SORT)}
      onSort={(next) => onSort(sortParam(next))}
    >
      {rows.map((row) => (
        <RouteRow key={row.route} row={row} onOpen={onOpen} />
      ))}
    </SortableTable>
  )
}

function RouteRow({
  row,
  onOpen
}: {
  row: EndpointRow
  onOpen: (route: string) => void
}): React.JSX.Element {
  return (
    <tr>
      <td>
        <ItemButton item={row.route} onOpen={onOpen}>
          <span className="font-mono text-ds-xs">
            <span className="text-muted">{methodOf(row.route)}</span> {pathOf(row.route)}
          </span>
        </ItemButton>
        <RouteBadges row={row} />
      </td>
      <td className="text-right">
        <LevelBars level={row.agony} max={4} />
      </td>
      <NumberCell note={formatRate(row.requests_per_min)}>{formatCount(row.requests)}</NumberCell>
      <NumberCell>{formatDuration(row.typical_ms)}</NumberCell>
      <NumberCell
        note={
          <Trend
            quiet
            now={row.problem_ms}
            before={row.prev_problem_ms}
            measure="tempo"
            format={formatDuration}
          />
        }
      >
        {formatDuration(row.problem_ms)}
      </NumberCell>
      <NumberCell>{formatPct(row.error_pct)}</NumberCell>
      <NumberCell note={formatDuration(row.total_ms)}>{formatPct(row.time_share_pct)}</NumberCell>
    </tr>
  )
}
