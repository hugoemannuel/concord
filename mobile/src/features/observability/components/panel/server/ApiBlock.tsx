import { Section, TileGrid, type Tile } from '../../../../team/components/kit/Blocks'
import { FactCard } from '../../../../team/components/kit/FactCard'
import { Notice } from '../../../../team/components/kit/LoadPane'
import { TimeChart } from '../../../../team/components/kit/TimeChart'
import type { RouteRow, ServerReport } from '../../../api/serverReport'
import { numberLabel } from '../../../lib/panel/reportFormat'
import { apiSummary } from '../../../lib/panel/serverHealth'
import { timeLabel } from '../../../lib/panel/timeLabel'
import { LastCollected } from './LastCollected'

type Api = ServerReport['api']
type ApiMinute = NonNullable<Api['latest']>

const ms = (v: number | null): string => `${numberLabel(v, 0)} ms`

function apiTiles(api: Api, latest: ApiMinute): Tile[] {
  const s = apiSummary(api)
  return [
    { label: 'Pedidos por minuto', value: numberLabel(s.perMinute, 0), hint: 'média no período' },
    { label: 'Erros 5xx', value: String(s.errors5xx), hint: 'no período', tone: s.errors5xx > 0 ? 'warning' : undefined },
    { label: 'p95 (pior)', value: ms(s.worstP95), hint: 'latência' },
    { label: 'Panics', value: String(s.panics), hint: 'no período', tone: s.panics > 0 ? 'warning' : undefined },
    { label: 'WebSockets abertos', value: numberLabel(latest.ws_open, 0), hint: 'agora' },
    // Dois cartões: o uso é de agora; as esperas são a soma do período.
    { label: 'Pool do banco', value: `${latest.db_in_use} de ${latest.db_max}`, hint: 'em uso agora' },
    { label: 'Esperas por conexão', value: String(s.dbWaits), hint: 'no período', tone: s.dbWaits > 0 ? 'warning' : undefined },
    { label: 'Goroutines', value: numberLabel(latest.goroutines, 0), hint: 'agora' },
    { label: 'Memória do Go', value: `${numberLabel(latest.heap_mb, 0)} MB`, hint: 'heap em uso' }
  ]
}

function ApiCharts({ series }: { series: Api['series'] }) {
  const common = { times: series.map((p) => p.at), pointLabel: timeLabel }
  const perMinute = (pick: (p: Api['series'][number]) => number): (number | null)[] => series.map((p) => (p.minutes ? pick(p) / p.minutes : null))
  return (
    <>
      <TimeChart {...common} title="Pedidos por minuto" unit="/min" series={[{ label: 'Pedidos', values: perMinute((p) => p.requests), slot: 1 }]} />
      <TimeChart
        {...common}
        title="Erros por minuto"
        unit="/min"
        series={[
          { label: '5xx', values: perMinute((p) => p.status_5xx), slot: 2 },
          { label: '4xx', values: perMinute((p) => p.status_4xx), slot: 1 }
        ]}
      />
      <TimeChart
        {...common}
        title="Latência"
        unit="ms"
        series={[
          { label: 'p50', values: series.map((p) => p.p50_ms), slot: 1 },
          { label: 'p95 (pior minuto)', values: series.map((p) => p.p95_ms), slot: 2 }
        ]}
      />
      <TimeChart
        {...common}
        title="Conexões"
        unit=""
        series={[
          { label: 'WebSockets abertos', values: series.map((p) => p.ws_open), slot: 1 },
          { label: 'Banco em uso', values: series.map((p) => p.db_in_use), slot: 2 }
        ]}
      />
    </>
  )
}

function RouteCard({ route: r }: { route: RouteRow }) {
  return (
    <FactCard
      title={r.route}
      facts={[
        { label: 'Pedidos', value: numberLabel(r.requests, 0) },
        { label: '5xx', value: String(r.status_5xx), tone: r.status_5xx > 0 ? 'danger' : undefined },
        { label: '4xx', value: String(r.status_4xx) },
        { label: 'Média', value: ms(r.avg_ms) },
        { label: 'p95', value: ms(r.p95_ms) },
        { label: 'Máx', value: ms(r.max_ms) },
        { label: 'Tempo total', value: `${numberLabel(r.total_ms / 1000, 1)} s` }
      ]}
    />
  )
}

/** A API: pedidos, 5xx, latência, conexões, pool, panics e as rotas mais lentas ou com erro. */
export function ApiBlock({ api, now }: { api: Api; now: number }) {
  if (!api.latest) {
    return (
      <Section title="API">
        <Notice>Sem métricas da API no período.</Notice>
      </Section>
    )
  }
  return (
    <>
      <Section title="API">
        <LastCollected minute={api.latest.minute} now={now} />
        <TileGrid tiles={apiTiles(api, api.latest)} />
        <ApiCharts series={api.series} />
      </Section>
      <Section title="Rotas da API">
        {api.routes.length === 0 ? <Notice>Nenhuma rota chamada no período.</Notice> : null}
        {api.routes.map((r) => (
          <RouteCard key={r.route} route={r} />
        ))}
      </Section>
    </>
  )
}
