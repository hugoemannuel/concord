import { useMemo, useState } from 'react'
import type { ApmTrace } from '../../api/apmTypes'
import { formatDuration } from '../../lib/apmFormat'
import {
  buildRootAppSegments,
  buildWaterfallRows,
  type SpanSegment,
  type WaterfallRow
} from '../../lib/waterfall'
import { AlertCircleIcon, ChevronRightIcon } from '../../../../shared/ui/icons'
import '../../../../shared/ui/chart/chart.css'

const COLOR = { app: 'var(--viz-1)', db: 'var(--viz-2)', other: 'var(--text-muted)' } as const
const GRID =
  'grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_4.5rem]'

/** O que aconteceu dentro de um pedido, na ordem: o código e cada consulta. */
export function EventSequence({ trace }: { trace: ApmTrace }): React.JSX.Element {
  const [grouped, setGrouped] = useState(true)
  const total = Math.max(trace.total_ms, 0.1)
  const rows = useMemo(() => buildWaterfallRows(trace.spans, grouped), [trace.spans, grouped])
  const appSegments = useMemo(() => buildRootAppSegments(total, trace.spans), [total, trace.spans])
  return (
    <div className="data-chart flex min-w-0 flex-col rounded-lg bg-surface p-3">
      <label className="flex min-h-10 cursor-pointer items-center gap-2 self-start text-ds-sm text-normal">
        <input
          type="checkbox"
          checked={grouped}
          onChange={(e) => setGrouped(e.target.checked)}
          className="focus-ring size-4 accent-brand"
        />
        Juntar consultas iguais
      </label>
      <div className={`${GRID} border-t border-subtle py-2`}>
        <span className="text-ds-sm font-medium text-strong">Código da rota</span>
        <Track segments={appSegments} total={total} color={COLOR.app} />
        <Duration ms={trace.app_ms} />
      </div>
      {rows.length === 0 && (
        <p className="border-t border-subtle py-3 text-ds-sm text-muted">
          Este pedido não foi ao banco.
        </p>
      )}
      {rows.map((row) => (
        <EventRow key={row.id} row={row} total={total} />
      ))}
      {trace.query_count > trace.spans.length && (
        <p className="border-t border-subtle pt-2 text-ds-xs text-muted">
          O pedido fez {trace.query_count} consultas; as primeiras {trace.spans.length} estão aqui.
        </p>
      )}
    </div>
  )
}

function EventRow({ row, total }: { row: WaterfallRow; total: number }): React.JSX.Element {
  return (
    <details className="group/event border-t border-subtle">
      <summary
        className={`focus-ring ${GRID} min-h-10 cursor-pointer list-none rounded py-2 hover:bg-hover [&::-webkit-details-marker]:hidden`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <ChevronRightIcon
            size={12}
            className="shrink-0 text-muted transition-transform group-open/event:rotate-90 motion-reduce:transition-none"
          />
          <span className="min-w-0 truncate font-mono text-ds-xs text-normal">{row.label}</span>
          {row.count > 1 && (
            <span
              className={`shrink-0 text-ds-xs tabular-nums ${row.isRepeated ? 'font-medium text-warning' : 'text-muted'}`}
            >
              {row.count} vezes
            </span>
          )}
          {row.hasError && (
            <span className="inline-flex shrink-0 items-center gap-1 text-ds-xs text-danger">
              <AlertCircleIcon size={12} />
              falhou
            </span>
          )}
        </span>
        <Track segments={row.segments} total={total} color={COLOR[row.kind]} />
        <Duration ms={row.selfMs} />
      </summary>
      <pre className="mb-2 max-h-64 overflow-auto rounded-md bg-input p-3 font-mono text-ds-xs whitespace-pre-wrap text-normal">
        {row.sql ?? row.label}
      </pre>
    </details>
  )
}

/** Quando aconteceu e quanto durou, na largura do pedido inteiro. No celular, embaixo do nome. */
function Track({
  segments,
  total,
  color
}: {
  segments: SpanSegment[]
  total: number
  color: string
}): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="relative col-span-2 row-start-2 block h-3 overflow-hidden rounded bg-fg/5 sm:col-span-1 sm:row-start-auto"
    >
      {segments.map((s) => (
        <span
          key={s.offsetMs}
          className="absolute inset-y-0"
          style={{
            left: `${Math.min(99, (s.offsetMs / total) * 100)}%`,
            width: `${Math.max(0.8, (s.durationMs / total) * 100)}%`,
            background: color
          }}
        />
      ))}
    </span>
  )
}

function Duration({ ms }: { ms: number }): React.JSX.Element {
  return (
    <span className="text-right text-ds-xs text-secondary tabular-nums">{formatDuration(ms)}</span>
  )
}
