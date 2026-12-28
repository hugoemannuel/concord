import type { TimelinePoint } from '../../api/apmTypes'
import {
  formatCount,
  formatDuration,
  formatPct,
  formatWhen,
  pointLabelFor
} from '../../lib/apmFormat'
import { LineChart } from '../../../../shared/ui/chart/LineChart'
import Fold from '../../../../shared/ui/Fold'
import { ScrollTable } from '../../../../shared/ui/ScrollTable'

/** Nos pontos das telas, `errors` são os desenhos acima de 16 ms. */
const slowPct = (p: TimelinePoint): number => (p.errors / p.count) * 100

/** Os gráficos dos desenhos (de todas as telas ou de uma) e a tabela deles. */
export function RenderCharts({
  timeline,
  from,
  to
}: {
  timeline: TimelinePoint[]
  from: string
  to: string
}): React.JSX.Element {
  const shared = {
    times: timeline.map((p) => p.at),
    pointLabel: pointLabelFor(from, to),
    showRange: true
  }
  const withData = timeline.filter((p) => p.count > 0)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        <LineChart
          {...shared}
          title="Tempo para desenhar"
          unit="ms"
          series={[
            { label: '95% em até', slot: 2, values: timeline.map((p) => p.p95_ms) },
            { label: 'Metade em até', slot: 1, dashed: true, values: timeline.map((p) => p.p50_ms) }
          ]}
        />
        <LineChart
          {...shared}
          title="Desenhos que engasgaram"
          unit="%"
          series={[
            {
              label: 'Acima de 16 ms',
              slot: 1,
              values: timeline.map((p) => (p.count > 0 ? slowPct(p) : null))
            }
          ]}
        />
      </div>
      <Fold title="Ver os números em tabela">
        <ScrollTable
          head={['Quando', 'Desenhos', 'Metade em até', '95% em até', 'Engasgaram']}
          label="Desenhos, ponto a ponto"
          className="max-h-96"
        >
          {withData.map((p) => (
            <tr key={p.at}>
              <td>{formatWhen(p.at)}</td>
              <td>{formatCount(p.count)}</td>
              <td>{formatDuration(p.p50_ms)}</td>
              <td>{formatDuration(p.p95_ms)}</td>
              <td>{formatPct(slowPct(p))}</td>
            </tr>
          ))}
        </ScrollTable>
      </Fold>
    </div>
  )
}
