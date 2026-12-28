import { TimeChart } from '../../../team/components/kit/TimeChart'
import type { ApmTotals, TimelinePoint } from '../../api/apmTypes'
import { pointLabelFor } from '../../lib/apmFormat'

interface PeriodChartsProps {
  timeline: TimelinePoint[]
  from: string
  to: string
}

/** Só onde houve medição; fora dela a linha tem uma lacuna, não um zero. */
const measured = (points: TimelinePoint[], valueOf: (p: TimelinePoint) => number): (number | null)[] => points.map((p) => (p.minutes > 0 ? valueOf(p) : null))

const axis = ({ timeline, from, to }: PeriodChartsProps) => ({ times: timeline.map((p) => p.at), pointLabel: pointLabelFor(from, to) })

/** Os gráficos dos pedidos (do servidor ou de uma rota). Tocar mostra os números do ponto. */
export function TrafficCharts({ totals, ...period }: PeriodChartsProps & { totals: ApmTotals }) {
  const { timeline } = period
  const shared = axis(period)
  return (
    <>
      <TimeChart
        {...shared}
        title="Tempo de resposta"
        unit="ms"
        series={[
          { label: '95% em até', slot: 2, values: timeline.map((p) => p.p95_ms) },
          { label: 'Metade em até', slot: 1, dashed: true, values: timeline.map((p) => p.p50_ms) }
        ]}
      />
      <TimeChart {...shared} title="Pedidos por minuto" unit="por min" series={[{ label: 'Pedidos', slot: 1, values: measured(timeline, (p) => p.rate) }]} />
      {totals.errors_4xx + totals.errors_5xx > 0 ? (
        <TimeChart
          {...shared}
          title="Pedidos com erro"
          unit={Math.max(...timeline.map((p) => p.errors)) === 1 ? 'pedido' : 'pedidos'}
          series={[
            { label: 'Com falha', slot: 2, values: measured(timeline, (p) => p.errors_5xx) },
            { label: 'Recusados', slot: 1, dashed: true, values: measured(timeline, (p) => p.errors - p.errors_5xx) }
          ]}
        />
      ) : null}
      <TimeChart {...shared} title="Parte do tempo gasta no banco" unit="%" series={[{ label: 'Banco', slot: 1, values: timeline.map((p) => (p.count > 0 ? p.db_share_pct : null)) }]} />
    </>
  )
}

/** Os gráficos dos desenhos: nos pontos das telas, `errors` são os que passaram de 16 ms. */
export function RenderCharts(period: PeriodChartsProps) {
  const { timeline } = period
  const shared = axis(period)
  return (
    <>
      <TimeChart
        {...shared}
        title="Tempo para desenhar"
        unit="ms"
        series={[
          { label: '95% em até', slot: 2, values: timeline.map((p) => p.p95_ms) },
          { label: 'Metade em até', slot: 1, dashed: true, values: timeline.map((p) => p.p50_ms) }
        ]}
      />
      <TimeChart {...shared} title="Desenhos que engasgaram" unit="%" series={[{ label: 'Acima de 16 ms', slot: 1, values: timeline.map((p) => (p.count > 0 ? (p.errors / p.count) * 100 : null)) }]} />
    </>
  )
}
