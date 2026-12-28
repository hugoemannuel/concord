import type { ApmData } from '../../lib/apmData'
import type { ApmRange, ApmSummary } from '../../api/apmTypes'
import { APM_RANGES } from '../../lib/apmFormat'
import type { ApmZoom } from '../../lib/apmUrl'
import { collectionNote, oldDataNote } from '../../lib/collection'
import { AlertCircleIcon, RefreshIcon } from '../../../../shared/ui/icons'
import IconButton from '../../../../shared/ui/IconButton'
import { DataBlock } from '../shared/DataBlock'
import { PeriodRail } from './PeriodRail'

/** O topo da aba: que período ela mostra e a linha do tempo dele. Vale para todas as visões. */
export function PeriodCard({
  state,
  range,
  zoom,
  onRange,
  onZoom,
  onRefresh
}: {
  state: ApmData<ApmSummary>
  range: ApmRange
  zoom: ApmZoom | null
  onRange: (range: ApmRange) => void
  onZoom: (zoom: ApmZoom | null) => void
  onRefresh: () => void
}): React.JSX.Element {
  return (
    <section aria-label="Período" className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Período" className="flex min-w-0 flex-wrap gap-1">
          {APM_RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={r.key === range}
              aria-label={r.title}
              onClick={() => onRange(r.key)}
              className={`focus-ring min-h-10 cursor-pointer rounded-md px-3 text-ds-sm font-medium transition-colors ${
                r.key === range ? 'bg-brand text-white' : 'bg-fg/10 text-normal hover:bg-fg/15'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {state.data && <Note summary={state.data} />}
          <IconButton
            icon={RefreshIcon}
            label="Atualizar agora"
            aria-busy={state.busy}
            onClick={onRefresh}
          />
        </div>
      </div>
      <DataBlock state={state} what="a linha do tempo" onRetry={onRefresh}>
        {(summary) => (
          <>
            <PeriodRail series={summary.period} zoom={zoom} onZoom={onZoom} />
            <OldData summary={summary} />
          </>
        )}
      </DataBlock>
    </section>
  )
}

function Note({ summary }: { summary: ApmSummary }): React.JSX.Element {
  const { text, warn } = collectionNote(summary)
  return (
    <span
      className={`flex items-center gap-1.5 text-ds-xs ${warn ? 'text-warning' : 'text-muted'}`}
    >
      {warn && <AlertCircleIcon size={12} className="shrink-0" />}
      {text}
    </span>
  )
}

function OldData({ summary }: { summary: ApmSummary }): React.JSX.Element | null {
  const note = oldDataNote(summary)
  return note ? <p className="text-ds-xs text-muted">{note}</p> : null
}
