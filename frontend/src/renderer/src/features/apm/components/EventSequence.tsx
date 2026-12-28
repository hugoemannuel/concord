import { useMemo, useState } from 'react'
import type { ApmTrace } from '../api/apm'
import { formatDuration } from '../lib/apmFormat'
import { buildRootAppSegments, buildWaterfallRows } from '../lib/waterfall'
import { AlertCircleIcon } from '../../../shared/ui/icons'
import './apmChart.css'

/** Sequência de eventos (Waterfall) estilo Skylight com N+1 condensável e SQL expansível. */
export function EventSequence({
  trace,
  condense
}: {
  trace: ApmTrace
  condense: boolean
}): React.JSX.Element {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const totalMs = Math.max(trace.total_ms, 0.1)
  const rows = useMemo(() => buildWaterfallRows(trace.spans ?? [], condense), [trace.spans, condense])
  const appSegments = useMemo(
    () => buildRootAppSegments(totalMs, trace.spans ?? []),
    [totalMs, trace.spans]
  )

  return (
    <section className="apm-chart flex flex-col gap-2 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex items-center justify-between border-b border-subtle pb-2 text-ds-xs font-medium text-muted">
        <span>Sequência de eventos</span>
        <span>Tempo próprio</span>
      </div>

      {/* Linha raiz do endpoint */}
      <div className="grid grid-cols-[minmax(140px,220px)_1fr_76px] items-center gap-3 rounded bg-fg/5 px-2 py-2">
        <span className="truncate font-mono text-ds-xs font-semibold text-strong" title={trace.route}>
          {trace.route}
        </span>
        <div className="relative h-4 overflow-hidden rounded" style={{ backgroundColor: 'var(--apm-app-soft)' }}>
          {appSegments.map((seg, i) => (
            <span
              key={i}
              className="absolute top-0 bottom-0"
              style={{
                left: `${(seg.offsetMs / totalMs) * 100}%`,
                width: `${Math.max(0.8, (seg.durationMs / totalMs) * 100)}%`,
                backgroundColor: 'var(--apm-app)'
              }}
            />
          ))}
        </div>
        <span className="text-right text-ds-xs font-medium text-strong tabular-nums">
          {formatDuration(trace.app_ms)}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="py-4 text-center text-ds-xs text-muted">
          Nenhuma query SQL registrada neste trace.
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-subtle">
          {rows.map((row) => {
            const expanded = expandedId === row.id
            const color =
              row.kind === 'db'
                ? 'var(--apm-db)'
                : row.kind === 'other'
                  ? 'var(--apm-other)'
                  : 'var(--apm-app)'
            return (
              <div key={row.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : row.id)}
                  className="focus-ring grid grid-cols-[minmax(140px,220px)_1fr_76px] items-center gap-3 rounded px-2 py-2 text-left transition-colors hover:bg-hover"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="truncate font-mono text-ds-xs"
                      style={{ color }}
                      title={row.label}
                    >
                      {row.count > 1 ? `${row.count} itens · ${row.label}` : row.label}
                    </span>
                    {row.hasError && <AlertCircleIcon size={12} className="shrink-0 text-danger" />}
                  </span>

                  <div className="relative h-4 overflow-hidden rounded bg-fg/5">
                    {row.segments.map((seg, idx) => (
                      <span
                        key={idx}
                        className="absolute top-0 bottom-0 rounded-full"
                        style={{
                          left: `${Math.min(99, (seg.offsetMs / totalMs) * 100)}%`,
                          width: `${Math.max(1, (seg.durationMs / totalMs) * 100)}%`,
                          backgroundColor: seg.error ? 'var(--red)' : color
                        }}
                      />
                    ))}
                  </div>

                  <span className="text-right text-ds-xs text-secondary tabular-nums">
                    {formatDuration(row.selfMs)}
                  </span>
                </button>
                {expanded && row.sql && (
                  <pre className="mx-2 mb-2 overflow-x-auto rounded-md bg-input p-3 font-mono text-ds-xs text-normal">
                    {row.sql}
                  </pre>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
