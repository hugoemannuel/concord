import { useMemo, useState } from 'react'
import type { EndpointDetail } from '../api/apm'
import { formatDuration, formatSegmentRange, formatTooltipTime } from '../lib/apmFormat'
import {
  boundsForSelection,
  filterTracesBySelection,
  type IndexSelection
} from '../lib/histogramRange'
import { DistributionChart } from './DistributionChart'
import { EventSequence } from './EventSequence'
import { SummaryBreakdown } from './SummaryBreakdown'
import Button from '../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../shared/ui/icons'

/** Visão detalhada de um Endpoint (Histograma + Resumo + Waterfall). */
export function EndpointDetailView({
  detail,
  onBack
}: {
  detail: EndpointDetail
  onBack: () => void
}): React.JSX.Element {
  const maxIdx = Math.max(0, detail.distribution.length - 1)
  const [selection, setSelection] = useState<IndexSelection>({ start: 0, end: maxIdx })
  const [condense, setCondense] = useState(true)
  const [traceIdx, setTraceIdx] = useState(0)

  const matchingTraces = useMemo(
    () => filterTracesBySelection(detail.traces, detail.distribution, selection),
    [detail.traces, detail.distribution, selection]
  )
  const activeTrace = matchingTraces[Math.min(traceIdx, Math.max(0, matchingTraces.length - 1))]
  const bounds = boundsForSelection(detail.distribution, selection)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={onBack}>
            Voltar
          </Button>
          <h2 className="truncate font-mono text-ds-md font-semibold text-strong">
            {detail.route}
          </h2>
          <span className="rounded bg-fg/10 px-2 py-0.5 text-ds-xs text-muted">
            {detail.response_kind}
          </span>
        </div>
        <span className="text-ds-xs text-muted tabular-nums">
          p50 {formatDuration(detail.p50_ms)} · p95 {formatDuration(detail.p95_ms)}
        </span>
      </div>

      <DistributionChart
        title="Distribuição de tempo de resposta"
        bars={detail.distribution}
        selection={selection}
        onChange={(next) => {
          setSelection(next)
          setTraceIdx(0)
        }}
      />

      <SummaryBreakdown
        segmentLabel={formatSegmentRange(bounds.minMs, bounds.maxMs)}
        countLabel="Requisições"
        count={detail.requests}
        avgMs={detail.avg_ms}
        breakdown={detail.breakdown}
        condense={condense}
        onToggleCondense={setCondense}
      />

      {matchingTraces.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-ds-xs font-medium text-muted">Traces capturados:</span>
          {matchingTraces.slice(0, 8).map((tr, idx) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => setTraceIdx(idx)}
              className={`focus-ring rounded px-2 py-1 text-ds-xs tabular-nums ${
                idx === traceIdx
                  ? 'bg-brand/20 font-medium text-brand'
                  : 'bg-fg/5 text-secondary hover:bg-hover'
              }`}
              title={formatTooltipTime(tr.captured_at)}
            >
              {formatDuration(tr.total_ms)} ({tr.query_count} sql)
            </button>
          ))}
        </div>
      )}

      {activeTrace ? (
        <EventSequence trace={activeTrace} condense={condense} />
      ) : (
        <section className="rounded-lg border border-subtle bg-surface p-6 text-center text-ds-sm text-muted">
          Nenhum trace representativo salvo para este endpoint ainda.
        </section>
      )}
    </div>
  )
}
