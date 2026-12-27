import { useState } from 'react'
import type { ApmRange } from '../api/apm'
import { useApmDetail, type ApmSelection, type DetailState } from '../hooks/useApmDetail'
import { useApmOverview, type ApmMode, type OverviewState } from '../hooks/useApmOverview'
import { EndpointDetailView } from './EndpointDetailView'
import { EndpointsTable } from './EndpointsTable'
import { OverviewTimeline } from './OverviewTimeline'
import { RenderDetailView } from './RenderDetailView'
import { RenderScreensTable } from './RenderScreensTable'
import { TimeRangeBar } from './TimeRangeBar'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { DatabaseIcon, LayersIcon, RefreshIcon } from '../../../shared/ui/icons'
import { Skeleton, SkeletonRegion } from '../../../shared/ui/skeleton/Skeleton'

function ApmSkeleton(): React.JSX.Element {
  return (
    <SkeletonRegion label="Carregando métricas de desempenho…" className="flex flex-col gap-4">
      <Skeleton className="h-48 rounded-lg" />
      <Skeleton className="h-64 rounded-lg" />
    </SkeletonRegion>
  )
}

function ModeToggle({
  mode,
  onChange
}: {
  mode: ApmMode
  onChange: (next: ApmMode) => void
}): React.JSX.Element {
  return (
    <div
      className="inline-flex rounded-lg border border-subtle bg-surface p-1"
      role="group"
      aria-label="Tipo de observabilidade"
    >
      <button
        type="button"
        onClick={() => onChange('api')}
        aria-pressed={mode === 'api'}
        className={`focus-ring inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-ds-sm font-medium transition-colors ${
          mode === 'api' ? 'bg-brand/20 text-brand' : 'text-secondary hover:text-strong'
        }`}
      >
        <DatabaseIcon size={16} />
        <span>API e queries</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('render')}
        aria-pressed={mode === 'render'}
        className={`focus-ring inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-ds-sm font-medium transition-colors ${
          mode === 'render' ? 'bg-brand/20 text-brand' : 'text-secondary hover:text-strong'
        }`}
      >
        <LayersIcon size={16} />
        <span>Render do app</span>
      </button>
    </div>
  )
}

export function DetailBody({
  state,
  onBack
}: {
  state: DetailState
  onBack: () => void
}): React.JSX.Element {
  if (state.status === 'loading') return <ApmSkeleton />
  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-subtle bg-surface p-6">
        <p className="text-ds-sm text-danger">Não foi possível carregar o detalhe.</p>
        <Button variant="ghost" onClick={onBack}>
          Voltar à lista
        </Button>
      </div>
    )
  }
  return state.mode === 'api' ? (
    <EndpointDetailView detail={state.data} onBack={onBack} />
  ) : (
    <RenderDetailView detail={state.data} onBack={onBack} />
  )
}

export function OverviewBody({
  state,
  range,
  onRange,
  onSelect,
  onRetry
}: {
  state: OverviewState
  range: ApmRange
  onRange: (next: ApmRange) => void
  onSelect: (sel: ApmSelection) => void
  onRetry: () => void
}): React.JSX.Element {
  if (state.status === 'loading') return <ApmSkeleton />
  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-subtle bg-surface p-6">
        <p className="text-ds-sm text-danger">
          Não foi possível carregar as métricas de desempenho.
        </p>
        <Button variant="ghost" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (state.mode === 'api') {
    const data = state.data
    return (
      <>
        <OverviewTimeline
          range={range}
          problemMs={data.problem_ms}
          typicalMs={data.typical_ms}
          ratePerMin={data.requests_per_min}
          rateLabel="Requisições"
          points={data.timeline}
        />
        <EndpointsTable
          rows={data.endpoints}
          onSelect={(row) =>
            onSelect({ mode: 'api', route: row.route, kind: row.response_kind })
          }
        />
        <TimeRangeBar range={range} label={data.label} points={data.timeline} onChange={onRange} />
      </>
    )
  }
  const data = state.data
  return (
    <>
      <OverviewTimeline
        range={range}
        problemMs={data.problem_ms}
        typicalMs={data.typical_ms}
        ratePerMin={data.renders_per_min}
        rateLabel="Renders"
        points={data.timeline}
      />
      <RenderScreensTable
        rows={data.screens}
        onSelect={(screen) => onSelect({ mode: 'render', screen })}
      />
      <TimeRangeBar range={range} label={data.label} points={data.timeline} onChange={onRange} />
    </>
  )
}

/** Aba Desempenho do Painel do time (/admin/desempenho), inspirada no Skylight.io. */
export default function ApmTab(): React.JSX.Element {
  const [mode, setMode] = useState<ApmMode>('api')
  const [range, setRange] = useState<ApmRange>('6h')
  const [selection, setSelection] = useState<ApmSelection | null>(null)
  const overview = useApmOverview(mode, range)
  const detail = useApmDetail(selection, range)

  const switchMode = (next: ApmMode): void => {
    setMode(next)
    setSelection(null)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ModeToggle mode={mode} onChange={switchMode} />
        <IconButton
          icon={RefreshIcon}
          label="Atualizar métricas"
          variant="ghost"
          onClick={overview.reload}
        />
      </div>

      {selection ? (
        <DetailBody state={detail} onBack={() => setSelection(null)} />
      ) : (
        <OverviewBody
          state={overview.state}
          range={range}
          onRange={setRange}
          onSelect={setSelection}
          onRetry={overview.reload}
        />
      )}
    </div>
  )
}
