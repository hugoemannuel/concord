import { fetchQueries, type QueriesOverview } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { useReturnFocus } from '../../hooks/useReturnFocus'
import { formatDuration, shownLabel } from '../../lib/apmFormat'
import { windowQuery } from '../../lib/apmUrl'
import { visibleQueries } from '../../lib/queryTable'
import type { ApmViewProps } from '../../lib/viewProps'
import { DataBlock } from '../shared/DataBlock'
import { EmptyPeriod } from '../shared/EmptyPeriod'
import { UrlSearch } from '../shared/UrlSearch'
import { QueriesGrid } from './QueriesTable'
import { QueryDetailView } from './QueryDetailView'

/** "Qual consulta ao banco pesa mais?" */
export function QueriesView(props: ApmViewProps): React.JSX.Element {
  const { url, version, onRetry, onOpen } = props
  const list = useApmData(fetchQueries, url.item ? null : windowQuery(url), version)
  useReturnFocus(url.item, list.data !== null)
  if (url.item)
    return (
      <QueryDetailView
        key={url.item}
        url={url}
        version={version}
        onRetry={onRetry}
        onOpen={onOpen}
      />
    )
  return (
    <DataBlock state={list} what="as consultas" onRetry={onRetry} tall>
      {(data) => <QueriesBody data={data} {...props} />}
    </DataBlock>
  )
}

export function QueriesBody({
  data: { queries, db_total_ms: dbTotal },
  url,
  onFilter,
  onOpen
}: Pick<ApmViewProps, 'url' | 'onFilter' | 'onOpen'> & {
  data: QueriesOverview
}): React.JSX.Element {
  if (queries.length === 0) return <EmptyPeriod view="consultas" />
  const rows = visibleQueries(queries, url.search, url.sort)
  return (
    <>
      <UrlSearch
        value={url.search}
        onChange={(search) => onFilter({ search })}
        placeholder="Buscar consulta, tabela ou rota"
      />
      <p role="status" className="text-ds-sm text-muted">
        {shownLabel(rows.length, queries.length, 'consulta', 'consultas')}. O servidor passou{' '}
        {formatDuration(dbTotal)} esperando o banco neste período.
      </p>
      {rows.length === 0 ? (
        <p className="rounded-lg bg-surface p-6 text-center text-ds-sm text-muted">
          Nenhuma consulta com esta busca.
        </p>
      ) : (
        <QueriesGrid
          rows={rows}
          sort={url.sort}
          onSort={(sort) => onFilter({ sort })}
          onOpen={(id) => onOpen('consultas', id)}
        />
      )}
    </>
  )
}
