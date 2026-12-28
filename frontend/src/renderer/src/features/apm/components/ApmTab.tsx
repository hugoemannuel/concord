import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchSummary } from '../api/apm'
import { useApmData } from '../hooks/useApmData'
import { useAutoRefresh } from '../hooks/useAutoRefresh'
import {
  APM_VIEWS,
  openView,
  readApmUrl,
  windowQuery,
  withRange,
  writeApmUrl,
  type ApmUrl
} from '../lib/apmUrl'
import { refreshEvery } from '../lib/collection'
import type { ApmViewProps } from '../lib/viewProps'
import { OverviewView } from './overview/OverviewView'
import { QueriesView } from './queries/QueriesView'
import { RoutesView } from './routes/RoutesView'
import { ScreensView } from './screens/ScreensView'
import { PeriodCard } from './timeline/PeriodCard'
import { ViewSwitch } from './ViewSwitch'

const ITEM_VIEWS = { rotas: RoutesView, consultas: QueriesView, telas: ScreensView }

/**
 * Aba Desempenho do painel do time (/admin/desempenho, ADR 0149). O período fica
 * no topo e vale para todas as visões; o que a pessoa escolheu fica na URL.
 */
export default function ApmTab(): React.JSX.Element {
  const [params, setParams] = useSearchParams()
  const url = useMemo(() => readApmUrl(params), [params])
  const { version, refresh } = useAutoRefresh(refreshEvery(url.range, url.zoom))
  const query = windowQuery(url)
  const summary = useApmData(fetchSummary, query, version)

  // Período e filtro trocam o endereço; abrir algo empilha (o voltar fecha).
  const replace = (patch: Partial<ApmUrl>): void =>
    setParams(writeApmUrl({ ...url, ...patch }), { replace: true })
  const open: ApmViewProps['onOpen'] = (view, item) => {
    // "Todas as rotas" não empilha: o voltar do navegador não reabre o detalhe.
    const closing = view === url.view && item === ''
    setParams(writeApmUrl(openView(url, view, item)), { replace: closing })
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PeriodCard
        state={summary}
        range={url.range}
        zoom={url.zoom}
        onRange={(range) => replace(withRange(url, range))}
        onZoom={(zoom) => replace({ zoom })}
        onRefresh={refresh}
      />
      <ViewSwitch view={url.view} onChange={(view) => open(view, '')} />
      {/* Com um item aberto, o título é o dele. */}
      {!url.item && <h2 className="sr-only">{APM_VIEWS.find((v) => v.id === url.view)?.label}</h2>}
      {url.view === 'geral' ? (
        <OverviewView
          summary={summary}
          query={query}
          version={version}
          onOpen={open}
          onRetry={refresh}
        />
      ) : (
        <ItemView url={url} version={version} onRetry={refresh} onFilter={replace} onOpen={open} />
      )}
    </div>
  )
}

function ItemView(props: ApmViewProps): React.JSX.Element | null {
  if (props.url.view === 'geral') return null
  const View = ITEM_VIEWS[props.url.view]
  return <View {...props} />
}
