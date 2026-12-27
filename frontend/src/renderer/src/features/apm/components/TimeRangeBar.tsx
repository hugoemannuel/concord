import type { ApmRange, TimelinePoint } from '../api/apm'
import { APM_RANGES } from '../lib/apmFormat'
import { CalendarIcon } from '../../../shared/ui/icons'
import './apmChart.css'

/** Barra inferior estilo Skylight com atalhos de janela temporal e mini sparkline. */
export function TimeRangeBar({
  range,
  label,
  points,
  onChange
}: {
  range: ApmRange
  label: string
  points: TimelinePoint[]
  onChange: (next: ApmRange) => void
}): React.JSX.Element {
  const maxVal = Math.max(1, ...points.map((p) => p.p95_ms))
  const barSample = points.slice(-36)

  return (
    <div className="apm-chart flex flex-col gap-2 rounded-lg border border-subtle bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Janela de tempo">
          <span className="mr-1.5 text-ds-xs font-medium text-muted">Janela:</span>
          {APM_RANGES.map((item) => {
            const active = item.key === range
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChange(item.key)}
                className={`focus-ring rounded px-2 py-1 text-ds-xs font-medium transition-colors ${
                  active
                    ? 'bg-brand/20 text-brand'
                    : 'text-secondary hover:bg-hover hover:text-strong'
                }`}
                aria-pressed={active}
              >
                {item.label}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-1.5 text-ds-xs text-muted">
          <CalendarIcon size={16} />
          <span>{label}</span>
        </div>
      </div>

      {barSample.length > 0 && (
        <div className="flex h-6 items-end gap-px rounded bg-fg/5 px-1 pt-1" aria-hidden="true">
          {barSample.map((pt, idx) => {
            const pct = Math.max(8, Math.round((pt.p95_ms / maxVal) * 100))
            return (
              <span
                key={`${pt.at}-${idx}`}
                className="flex-1 rounded-t"
                style={{ height: `${pct}%`, backgroundColor: 'var(--apm-hist)' }}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
