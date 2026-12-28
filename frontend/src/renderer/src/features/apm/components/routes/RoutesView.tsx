import { fetchEndpoints, type EndpointRow } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { useReturnFocus } from '../../hooks/useReturnFocus'
import { windowQuery } from '../../lib/apmUrl'
import { visibleRoutes } from '../../lib/routeFilters'
import type { ApmViewProps } from '../../lib/viewProps'
import { DataBlock } from '../shared/DataBlock'
import { EmptyPeriod } from '../shared/EmptyPeriod'
import { RouteDetailView } from './RouteDetailView'
import { RouteFilters } from './RouteFilters'
import { RoutesTable } from './RoutesTable'

/** A tabela de rotas ou, com uma aberta, tudo sobre ela. */
export function RoutesView(props: ApmViewProps): React.JSX.Element {
  const { url, version, onRetry, onOpen } = props
  const list = useApmData(fetchEndpoints, url.item ? null : windowQuery(url), version)
  useReturnFocus(url.item, list.data !== null)
  if (url.item)
    return (
      <RouteDetailView
        key={url.item}
        url={url}
        version={version}
        onRetry={onRetry}
        onOpen={onOpen}
      />
    )
  return (
    <DataBlock state={list} what="as rotas" onRetry={onRetry} tall>
      {({ endpoints }) => <RoutesBody endpoints={endpoints} {...props} />}
    </DataBlock>
  )
}

export function RoutesBody({
  endpoints,
  url,
  onFilter,
  onOpen
}: Pick<ApmViewProps, 'url' | 'onFilter' | 'onOpen'> & {
  endpoints: EndpointRow[]
}): React.JSX.Element {
  if (endpoints.length === 0) return <EmptyPeriod view="rotas" />
  const rows = visibleRoutes(endpoints, url)
  return (
    <>
      <RouteFilters rows={endpoints} shown={rows.length} url={url} onChange={onFilter} />
      {rows.length === 0 ? (
        <p className="rounded-lg bg-surface p-6 text-center text-ds-sm text-muted">
          Nenhuma rota com estes filtros.
        </p>
      ) : (
        <RoutesTable
          rows={rows}
          sort={url.sort}
          onSort={(sort) => onFilter({ sort })}
          onOpen={(route) => onOpen('rotas', route)}
        />
      )}
    </>
  )
}
