import { useState, type ComponentType } from 'react'
import { TabStrip } from '../../team/components/kit/TabStrip'
import { fetchSummary, type ApmRange } from '../api/apm'
import { useApmData } from '../hooks/useApmData'
import { useAutoRefresh } from '../hooks/useAutoRefresh'
import { APM_VIEWS, DEFAULT_RANGE, windowQuery, type ApmItemView, type ApmView } from '../lib/apmUrl'
import { refreshEvery } from '../lib/collection'
import type { ApmViewProps } from '../lib/viewProps'
import { OverviewView } from './overview/OverviewView'
import { PeriodHeader } from './PeriodHeader'
import { QueriesView } from './queries/QueriesView'
import { RoutesView } from './routes/RoutesView'
import { ScreensView } from './screens/ScreensView'

const ITEM_VIEWS: Record<ApmItemView, ComponentType<ApmViewProps>> = { rotas: RoutesView, consultas: QueriesView, telas: ScreensView }

/** Aba Desempenho do painel do time (ADR 0149): o período vale para as quatro visões. */
export function ApmTab() {
  const [view, setView] = useState<ApmView>('geral')
  const [range, setRange] = useState<ApmRange>(DEFAULT_RANGE)
  const { version, refresh } = useAutoRefresh(refreshEvery(range))
  const summary = useApmData(fetchSummary, windowQuery(range), version)
  const props = { range, version, onRetry: refresh, top: <PeriodHeader range={range} summary={summary} onRange={setRange} /> }
  const ItemView = view === 'geral' ? null : ITEM_VIEWS[view]
  return (
    <>
      <TabStrip label="Visões do desempenho" tabs={APM_VIEWS} active={view} onSelect={setView} />
      {ItemView ? <ItemView {...props} /> : <OverviewView {...props} summary={summary} />}
    </>
  )
}
