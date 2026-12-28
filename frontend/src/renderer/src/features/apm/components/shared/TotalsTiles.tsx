import type { ApmTotals } from '../../api/apmTypes'
import { formatDuration, formatPct, formatRate } from '../../lib/apmFormat'
import { enoughFor } from '../../lib/compare'
import { TileGrid } from '../../../../shared/ui/StatTile'
import { numberLabel } from '../../../../shared/lib/numberLabel'
import { ComparedWith } from './ComparedWith'
import { MetricTile } from './MetricTile'

/** Os oito números de um período, cada um contra o período anterior. */
export function TotalsTiles({
  current: c,
  previous: p
}: {
  current: ApmTotals
  previous: ApmTotals | null
}): React.JSX.Element {
  const time = { format: formatDuration, measure: 'tempo' } as const
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TileGrid>
        <MetricTile
          label="Pedidos por minuto"
          term="pedidos"
          value={c.requests_per_min}
          before={p?.requests_per_min}
          format={formatRate}
          measure="volume"
        />
        <MetricTile
          {...time}
          label="Metade em até"
          term="p50"
          value={c.p50_ms}
          before={p?.p50_ms}
          tooFew={!enoughFor('p50', c.requests)}
        />
        <MetricTile
          {...time}
          label="95% em até"
          term="p95"
          value={c.p95_ms}
          before={p?.p95_ms}
          tooFew={!enoughFor('p95', c.requests)}
        />
        <MetricTile
          {...time}
          label="99% em até"
          term="p99"
          value={c.p99_ms}
          before={p && enoughFor('p99', p.requests) ? p.p99_ms : null}
          tooFew={!enoughFor('p99', c.requests)}
        />
        <MetricTile
          label="Com falha"
          term="falhas"
          value={c.error_pct}
          before={p?.error_pct}
          format={formatPct}
          measure="fatia"
        />
        <MetricTile
          label="Recusados"
          term="recusas"
          value={c.refused_pct}
          before={p?.refused_pct}
          format={formatPct}
          measure="fatia"
        />
        <MetricTile
          {...time}
          label="Banco por pedido"
          term="banco"
          value={c.db_ms_per_request}
          before={p?.db_ms_per_request}
        />
        <MetricTile
          label="Consultas por pedido"
          term="consultasPorPedido"
          value={c.queries_per_request}
          before={p?.queries_per_request}
          format={numberLabel}
          measure="volume"
        />
      </TileGrid>
      <ComparedWith previous={p} />
    </div>
  )
}
