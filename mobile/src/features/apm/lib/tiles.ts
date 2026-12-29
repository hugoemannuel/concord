// Os números do resumo em blocos: o valor, o tom e a comparação com o período anterior. Puro.
// No desktop isso mora em TotalsTiles, RenderTiles, MetricTile e Trend.
import { numberLabel } from '../../../shared/lib/numberLabel'
import type { Tile, Tone } from '../../team/components/kit/Blocks'
import type { ApmTotals, RenderTotals } from '../api/apmTypes'
import { formatCount, formatDuration, formatPct, formatRate } from './apmFormat'
import { enoughFor, trendOf, trendText, type Measure } from './compare'

interface Metric {
  label: string
  value: number
  format: (value: number) => string
  before?: number | null
  measure: Measure
  /** Pedidos de menos para o número querer dizer algo. */
  tooFew?: boolean
}

const TONE: Partial<Record<ReturnType<typeof trendOf>, Tone>> = { melhor: 'good', pior: 'warning' }

function tileOf({ label, value, format, before, measure, tooFew }: Metric): Tile {
  if (tooFew) return { label, value: '—', hint: 'poucos dados para medir' }
  if (before == null) return { label, value: format(value) }
  const trend = trendOf(value, before, measure)
  return { label, value: format(value), hint: trendText(trend, format(before)), tone: TONE[trend] }
}

const time = { format: formatDuration, measure: 'tempo' } as const

/** Os três tempos de um conjunto de pedidos ou desenhos. */
const p50Tile = (now: number, before: number | undefined, count: number): Tile => tileOf({ ...time, label: 'Metade em até', value: now, before, tooFew: !enoughFor('p50', count) })
const p95Tile = (now: number, before: number | undefined, count: number): Tile => tileOf({ ...time, label: '95% em até', value: now, before, tooFew: !enoughFor('p95', count) })

/** Os oito números de um período, cada um contra o período anterior. */
export function totalsTiles(c: ApmTotals, p: ApmTotals | null): Tile[] {
  return [
    tileOf({ label: 'Pedidos por minuto', value: c.requests_per_min, before: p?.requests_per_min, format: formatRate, measure: 'volume' }),
    p50Tile(c.p50_ms, p?.p50_ms, c.requests),
    p95Tile(c.p95_ms, p?.p95_ms, c.requests),
    tileOf({ ...time, label: '99% em até', value: c.p99_ms, before: p && enoughFor('p99', p.requests) ? p.p99_ms : null, tooFew: !enoughFor('p99', c.requests) }),
    tileOf({ label: 'Com falha', value: c.error_pct, before: p?.error_pct, format: formatPct, measure: 'fatia' }),
    tileOf({ label: 'Recusados', value: c.refused_pct, before: p?.refused_pct, format: formatPct, measure: 'fatia' }),
    tileOf({ ...time, label: 'Banco por pedido', value: c.db_ms_per_request, before: p?.db_ms_per_request }),
    tileOf({ label: 'Consultas por pedido', value: c.queries_per_request, before: p?.queries_per_request, format: numberLabel, measure: 'volume' })
  ]
}

/** Os números dos desenhos de uma tela (ou de todas). */
export function renderTiles(c: RenderTotals, p: RenderTotals | null): Tile[] {
  return [
    tileOf({ label: 'Engasgaram', value: c.slow_pct, before: p?.slow_pct, format: formatPct, measure: 'fatia', tooFew: !enoughFor('p95', c.renders) }),
    p50Tile(c.p50_ms, p?.p50_ms, c.renders),
    p95Tile(c.p95_ms, p?.p95_ms, c.renders),
    tileOf({ label: 'Desenhos', value: c.renders, before: p?.renders, format: formatCount, measure: 'volume' })
  ]
}

/** "piorou, antes 120 ms" para uma coluna de lista; null quando não mudou de verdade. */
export function slowerNote(now: number, before: number | null): { text: string; tone?: Tone } | null {
  const trend = trendOf(now, before, 'tempo')
  if (trend === 'igual' || trend === 'sem-base') return null
  return { text: trendText(trend, formatDuration(before)), tone: TONE[trend] }
}
