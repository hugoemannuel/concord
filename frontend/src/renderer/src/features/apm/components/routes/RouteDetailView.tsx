import { fetchEndpointDetail, type EndpointDetail } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { itemQuery } from '../../lib/apmUrl'
import { mostRepeated, repeatedText } from '../../lib/routeDetail'
import type { ApmViewProps } from '../../lib/viewProps'
import { DatabaseIcon } from '../../../../shared/ui/icons'
import { QueriesTable } from '../queries/QueriesTable'
import { DataBlock } from '../shared/DataBlock'
import { DetailHeader } from '../shared/DetailHeader'
import { EmptyPeriod } from '../shared/EmptyPeriod'
import { Section } from '../shared/Section'
import { TotalsTiles } from '../shared/TotalsTiles'
import { TrafficCharts } from '../shared/TrafficCharts'
import { LayerBar } from './LayerBar'
import { RouteExamples } from './RouteExamples'
import { StatusList } from './StatusList'

/** "O que aconteceu nesta rota?" */
export function RouteDetailView({
  url,
  version,
  onRetry,
  onOpen
}: Omit<ApmViewProps, 'onFilter'>): React.JSX.Element {
  const state = useApmData(fetchEndpointDetail, itemQuery(url), version)
  return (
    <>
      <DetailHeader
        back="Todas as rotas"
        title={url.item}
        mono
        onBack={() => onOpen('rotas', '')}
      />
      <DataBlock state={state} what="esta rota" onRetry={onRetry} tall>
        {(detail) =>
          detail.requests === 0 ? (
            <EmptyPeriod view="rotas" />
          ) : (
            <RouteBody detail={detail} onOpenQuery={(id) => onOpen('consultas', id)} />
          )
        }
      </DataBlock>
    </>
  )
}

export function RouteBody({
  detail,
  onOpenQuery
}: {
  detail: EndpointDetail
  onOpenQuery: (id: string) => void
}): React.JSX.Element {
  const repeats = detail.current.n_plus_one_pct > 0
  return (
    <>
      <TotalsTiles current={detail.current} previous={detail.previous} />
      {repeats && (
        <p className="flex items-start gap-2 rounded-lg bg-surface p-3 text-ds-sm text-normal">
          <DatabaseIcon size={16} className="mt-0.5 shrink-0 text-warning" />
          {repeatedText(detail.current.n_plus_one_pct, mostRepeated(detail.queries))}
        </p>
      )}
      <Section title="Ao longo do período">
        <TrafficCharts
          timeline={detail.timeline}
          from={detail.from}
          to={detail.to}
          totals={detail.current}
        />
      </Section>
      <Section title="Para onde vai o tempo" term="camadas">
        <LayerBar breakdown={detail.breakdown} />
      </Section>
      <Section title="Erros">
        <StatusList detail={detail} />
      </Section>
      <Section
        title="Consultas desta rota"
        note="Só as que mais gastaram tempo do servidor são guardadas."
      >
        {detail.queries.length === 0 ? (
          <p className="rounded-lg bg-surface p-3 text-ds-sm text-muted">
            Nenhuma consulta guardada neste período.
          </p>
        ) : (
          <QueriesTable
            rows={detail.queries}
            share="Parte do banco nesta rota"
            onOpen={onOpenQuery}
          />
        )}
      </Section>
      <RouteExamples detail={detail} />
    </>
  )
}
