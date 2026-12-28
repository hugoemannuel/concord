import type { BreakdownPct } from '../api/apm'
import { formatDuration } from '../lib/apmFormat'
import './apmChart.css'

/** Barra de resumo estilo Skylight: segmento, volume, média e camadas App/DB/Outros. */
export function SummaryBreakdown({
  segmentLabel,
  countLabel,
  count,
  avgMs,
  breakdown,
  condense,
  onToggleCondense
}: {
  segmentLabel: string
  countLabel: string
  count: number
  avgMs: number
  breakdown: BreakdownPct
  condense: boolean
  onToggleCondense: (next: boolean) => void
}): React.JSX.Element {
  return (
    <section className="apm-chart flex flex-wrap items-center justify-between gap-4 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-center gap-5">
        <label className="flex cursor-pointer items-center gap-2 text-ds-sm text-secondary">
          <input
            type="checkbox"
            checked={condense}
            onChange={(e) => onToggleCondense(e.target.checked)}
            className="focus-ring size-4 rounded border-normal accent-brand"
          />
          <span>Condensar trace</span>
        </label>

        <div>
          <p className="text-ds-xxs font-medium text-muted">Segmento</p>
          <p className="text-ds-sm font-semibold text-strong tabular-nums">{segmentLabel}</p>
        </div>

        <div>
          <p className="text-ds-xxs font-medium text-muted">{countLabel}</p>
          <p className="text-ds-sm font-semibold text-strong tabular-nums">
            {count.toLocaleString('pt-BR')}
          </p>
        </div>

        <div>
          <p className="text-ds-xxs font-medium text-muted">Média</p>
          <p className="text-ds-sm font-semibold text-strong tabular-nums">
            {formatDuration(avgMs)}
          </p>
        </div>
      </div>

      <div className="flex min-w-[220px] flex-col gap-2">
        <div className="flex items-center gap-4 text-ds-xs">
          <span className="flex items-center gap-1.5 text-secondary">
            <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--apm-app)' }} />
            App <strong className="text-strong tabular-nums">{breakdown.app}%</strong>
          </span>
          <span className="flex items-center gap-1.5 text-secondary">
            <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--apm-db)' }} />
            DB <strong className="text-strong tabular-nums">{breakdown.db}%</strong>
          </span>
          <span className="flex items-center gap-1.5 text-secondary">
            <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--apm-other)' }} />
            Outros <strong className="text-strong tabular-nums">{breakdown.other}%</strong>
          </span>
        </div>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-fg/10">
          <span style={{ width: `${breakdown.app}%`, backgroundColor: 'var(--apm-app)' }} />
          <span style={{ width: `${breakdown.db}%`, backgroundColor: 'var(--apm-db)' }} />
          <span style={{ width: `${breakdown.other}%`, backgroundColor: 'var(--apm-other)' }} />
        </div>
      </div>
    </section>
  )
}
