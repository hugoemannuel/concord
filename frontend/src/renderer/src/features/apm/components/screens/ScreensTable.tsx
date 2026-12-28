import type { RenderScreenRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import { phaseName, screenName } from '../../lib/apmNames'
import {
  DEFAULT_SCREEN_SORT,
  SCREEN_SORT_KEYS,
  slowShare,
  sortedScreens,
  type ScreenSortKey
} from '../../lib/screenTable'
import { parseSort, sortParam } from '../../lib/tableSort'
import { ItemButton } from '../shared/ItemButton'
import { NumberCell, SortableTable, type Column } from '../shared/SortableTable'
import { Trend } from '../shared/Trend'

const COLUMNS: Column<ScreenSortKey>[] = [
  { label: 'Tela', sort: 'tela', text: true },
  { label: 'Quando', text: true },
  { label: 'Engasgaram', sort: 'engasgos', term: 'engasgos' },
  { label: 'Metade em até', sort: 'p50', term: 'p50' },
  { label: '95% em até', sort: 'p95', term: 'p95' },
  { label: 'Desenhos', sort: 'desenhos', term: 'desenhos' },
  { label: 'Trabalho evitado', sort: 'memo', term: 'memo' }
]

/** Cada parte do app, ao abrir e ao atualizar. */
export function ScreensTable({
  rows,
  sort,
  onSort,
  onOpen
}: {
  rows: RenderScreenRow[]
  sort: string
  onSort: (sort: string) => void
  onOpen: (screen: string) => void
}): React.JSX.Element {
  return (
    <SortableTable
      label="Telas do app"
      columns={COLUMNS}
      sort={parseSort(sort, SCREEN_SORT_KEYS, DEFAULT_SCREEN_SORT)}
      onSort={(next) => onSort(sortParam(next))}
    >
      {sortedScreens(rows, sort).map((r) => (
        <tr key={`${r.screen}:${r.phase}`}>
          <td>
            <ItemButton item={r.screen} onOpen={onOpen}>
              {screenName(r.screen)}
            </ItemButton>
          </td>
          <td>{phaseName(r.phase)}</td>
          <NumberCell note={`${formatCount(r.slow_renders)} vezes`}>
            {formatPct(slowShare(r))}
          </NumberCell>
          <NumberCell>{formatDuration(r.typical_ms)}</NumberCell>
          <NumberCell
            note={
              <Trend
                quiet
                now={r.problem_ms}
                before={r.prev_problem_ms}
                measure="tempo"
                format={formatDuration}
              />
            }
          >
            {formatDuration(r.problem_ms)}
          </NumberCell>
          <NumberCell>{formatCount(r.renders)}</NumberCell>
          <NumberCell>{formatPct(r.memo_saved_pct)}</NumberCell>
        </tr>
      ))}
    </SortableTable>
  )
}
