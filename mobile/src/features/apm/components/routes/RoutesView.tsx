import { router } from 'expo-router'
import { useState } from 'react'
import { ListPane } from '../../../team/components/kit/ListPane'
import { Notice } from '../../../team/components/kit/LoadPane'
import { apmItemRoute } from '../../../team/lib/teamArea'
import { fetchEndpoints } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { windowQuery } from '../../lib/apmUrl'
import { NO_ROUTE_FILTER, visibleRoutes, type RouteFilter } from '../../lib/routeFilters'
import type { ApmViewProps } from '../../lib/viewProps'
import { DataBlock, EmptyPeriod, RefreshFailed } from '../shared/DataBlock'
import { RouteCard } from './RouteCard'
import { RouteFilters } from './RouteFilters'

/** As rotas do servidor: um cartão por rota, com busca, filtros e ordem. */
export function RoutesView({ range, version, onRetry, top }: ApmViewProps) {
  const list = useApmData(fetchEndpoints, windowQuery(range), version)
  const [filter, setFilter] = useState<RouteFilter>(NO_ROUTE_FILTER)
  const all = list.data?.endpoints ?? []
  const rows = visibleRoutes(all, filter)
  return (
    <ListPane
      items={rows}
      keyOf={(r) => r.route}
      renderItem={(r) => <RouteCard row={r} onPress={() => router.push(apmItemRoute('rotas', r.route, range))} />}
      header={
        <>
          {top}
          <RefreshFailed state={list} what="as rotas" onRetry={onRetry} />
          {all.length > 0 ? <RouteFilters rows={all} shown={rows.length} filter={filter} onChange={(patch) => setFilter((f) => ({ ...f, ...patch }))} /> : null}
        </>
      }
      empty={
        <DataBlock state={{ ...list, failed: list.failed && list.data === null }} what="as rotas" onRetry={onRetry}>
          {() => (all.length === 0 ? <EmptyPeriod view="rotas" /> : <Notice>Nenhuma rota com estes filtros.</Notice>)}
        </DataBlock>
      }
      busy={list.busy}
      onReload={onRetry}
    />
  )
}
