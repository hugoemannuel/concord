import type { ApmTotals, TimelinePoint } from '../../api/apmTypes'
import {
  formatDuration,
  formatPct,
  formatRate,
  formatWhen,
  pointLabelFor
} from '../../lib/apmFormat'
import { LineChart, type ChartSeries } from '../../../../shared/ui/chart/LineChart'
import Fold from '../../../../shared/ui/Fold'
import { ScrollTable } from '../../../../shared/ui/ScrollTable'

interface Period {
  from: string
  to: string
}

const HEAD = [
  'Quando',
  'Pedidos por minuto',
  'Metade em até',
  '95% em até',
  'Com falha',
  'Recusados',
  'Tempo no banco'
]

/** Só onde houve medição; fora dela a linha tem uma lacuna, não um zero. */
const measured = (
  points: TimelinePoint[],
  valueOf: (p: TimelinePoint) => number | null
): (number | null)[] => points.map((p) => (p.minutes > 0 ? valueOf(p) : null))

/** Os gráficos dos pedidos (do servidor ou de uma rota) e os mesmos números em tabela. */
export function TrafficCharts({
  timeline,
  from,
  to,
  totals
}: Period & { timeline: TimelinePoint[]; totals: ApmTotals }): React.JSX.Element {
  const shared = {
    times: timeline.map((p) => p.at),
    pointLabel: pointLabelFor(from, to),
    showRange: true
  }
  const speed: ChartSeries[] = [
    { label: '95% em até', slot: 2, values: timeline.map((p) => p.p95_ms) },
    { label: 'Metade em até', slot: 1, dashed: true, values: timeline.map((p) => p.p50_ms) }
  ]
  const errors: ChartSeries[] = [
    { label: 'Com falha', slot: 2, values: measured(timeline, (p) => p.errors_5xx) },
    {
      label: 'Recusados',
      slot: 1,
      dashed: true,
      values: measured(timeline, (p) => p.errors - p.errors_5xx)
    }
  ]
  const mostErrors = Math.max(...timeline.map((p) => p.errors))
  const hasErrors = totals.errors_4xx + totals.errors_5xx > 0
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        <LineChart {...shared} title="Tempo de resposta" unit="ms" series={speed} />
        <LineChart
          {...shared}
          title="Pedidos por minuto"
          unit="por min"
          series={[{ label: 'Pedidos', slot: 1, values: measured(timeline, (p) => p.rate) }]}
        />
        {hasErrors && (
          <LineChart
            {...shared}
            title="Pedidos com erro"
            unit={mostErrors === 1 ? 'pedido' : 'pedidos'}
            series={errors}
          />
        )}
        <LineChart
          {...shared}
          title="Parte do tempo gasta no banco"
          unit="%"
          series={[
            {
              label: 'Banco',
              slot: 1,
              values: timeline.map((p) => (p.count > 0 ? p.db_share_pct : null))
            }
          ]}
        />
      </div>
      <Fold title="Ver os números em tabela">
        <ScrollTable head={HEAD} label="Números do período, ponto a ponto" className="max-h-96">
          {timeline.map((p) => (
            <PointRow key={p.at} point={p} />
          ))}
        </ScrollTable>
      </Fold>
    </div>
  )
}

function PointRow({ point: p }: { point: TimelinePoint }): React.JSX.Element {
  if (p.minutes <= 0) {
    return (
      <tr>
        <td>{formatWhen(p.at)}</td>
        <td colSpan={HEAD.length - 1} className="text-muted">
          sem medição
        </td>
      </tr>
    )
  }
  return (
    <tr>
      <td>{formatWhen(p.at)}</td>
      <td>{formatRate(p.rate)}</td>
      <td>{p.p50_ms === null ? '—' : formatDuration(p.p50_ms)}</td>
      <td>{p.p95_ms === null ? '—' : formatDuration(p.p95_ms)}</td>
      <td>{p.errors_5xx}</td>
      <td>{p.errors - p.errors_5xx}</td>
      <td>{p.count > 0 ? formatPct(p.db_share_pct) : '—'}</td>
    </tr>
  )
}
