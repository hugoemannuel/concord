import type { RenderTotals } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import { enoughFor } from '../../lib/compare'
import { TileGrid } from '../../../../shared/ui/StatTile'
import { ComparedWith } from '../shared/ComparedWith'
import { MetricTile } from '../shared/MetricTile'

export function RenderTiles({
  current: c,
  previous: p
}: {
  current: RenderTotals
  previous: RenderTotals | null
}): React.JSX.Element {
  const time = { format: formatDuration, measure: 'tempo' } as const
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TileGrid>
        <MetricTile
          label="Engasgaram"
          term="engasgos"
          value={c.slow_pct}
          before={p?.slow_pct}
          format={formatPct}
          measure="fatia"
          tooFew={!enoughFor('p95', c.renders)}
        />
        <MetricTile
          {...time}
          label="Metade em até"
          term="p50"
          value={c.p50_ms}
          before={p?.p50_ms}
          tooFew={!enoughFor('p50', c.renders)}
        />
        <MetricTile
          {...time}
          label="95% em até"
          term="p95"
          value={c.p95_ms}
          before={p?.p95_ms}
          tooFew={!enoughFor('p95', c.renders)}
        />
        <MetricTile
          label="Desenhos"
          term="desenhos"
          value={c.renders}
          before={p?.renders}
          format={formatCount}
          measure="volume"
        />
      </TileGrid>
      <ComparedWith previous={p} />
    </div>
  )
}
