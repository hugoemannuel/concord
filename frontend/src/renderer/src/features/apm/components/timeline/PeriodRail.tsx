import { memo } from 'react'
import type { ApmSeries } from '../../api/apmTypes'
import { useRailSelection } from '../../hooks/useRailSelection'
import { formatRate, formatWhen, pointLabelFor } from '../../lib/apmFormat'
import type { ApmZoom } from '../../lib/apmUrl'
import {
  gapsIn,
  pointReading,
  railHeights,
  railTop,
  selectionLabel,
  type RailEdge,
  type RailSelection
} from '../../lib/timeRail'
import Button from '../../../../shared/ui/Button'
import { XIcon } from '../../../../shared/ui/icons'
import '../../../../shared/ui/chart/chart.css'

/** Riscado = sem medição (diferente de uma barra zerada). */
const HATCH = 'repeating-linear-gradient(135deg, var(--text-muted) 0 1px, transparent 1px 6px)'

const place = ({ start, end }: RailSelection, count: number): React.CSSProperties => ({
  left: `${(start / count) * 100}%`,
  width: `${((end - start + 1) / count) * 100}%`
})

/**
 * A linha do tempo do período inteiro. Arrastar (ou tocar) escolhe um trecho, e
 * a aba toda passa a mostrar só ele; as duas pontas andam com as setas.
 */
export function PeriodRail({
  series,
  zoom,
  onZoom
}: {
  series: ApmSeries
  zoom: ApmZoom | null
  onZoom: (zoom: ApmZoom | null) => void
}): React.JSX.Element {
  const { selection, hover, track, trackProps, grabEdge, onEdgeKey, clear } = useRailSelection(
    series,
    zoom,
    onZoom
  )
  const count = series.points.length
  const whole = selection.start === 0 && selection.end === count - 1
  const chosen = whole
    ? 'Arraste ou toque na linha do tempo para ver só um trecho'
    : `Mostrando ${selectionLabel(series, selection)}`
  return (
    <div
      role="group"
      aria-label="Linha do tempo do período"
      className="data-chart flex min-w-0 flex-col gap-1"
    >
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-ds-sm">
        <span className={whole ? 'text-muted' : 'font-medium text-strong'}>
          {hover >= 0 ? pointReading(series, hover) : chosen}
        </span>
        {!whole && (
          <Button variant="secondary" icon={XIcon} onClick={clear}>
            Ver o período todo
          </Button>
        )}
      </div>
      <div className="px-6">
        <div
          ref={track}
          {...trackProps}
          className="relative h-16 cursor-crosshair touch-pan-y border-b border-normal select-none"
        >
          <Bars series={series} />
          {hover >= 0 && (
            <span
              className="pointer-events-none absolute inset-y-0 bg-fg/15"
              style={place({ start: hover, end: hover }, count)}
            />
          )}
          {!whole && <Outside selection={selection} count={count} />}
          {(['start', 'end'] as const).map((edge) => (
            <Handle
              key={edge}
              edge={edge}
              selection={selection}
              series={series}
              onPointerDown={(e) => grabEdge(edge, e)}
              onKeyDown={(e) => onEdgeKey(edge, e)}
            />
          ))}
        </div>
        <Axis series={series} />
      </div>
      <Legend series={series} />
    </div>
  )
}

const Bars = memo(function Bars({ series }: { series: ApmSeries }): React.JSX.Element {
  const { points } = series
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-end">
      {railHeights(points).map((height, i) => (
        <span
          key={points[i].at}
          className={`flex-1 ${points.length <= 80 ? 'mx-px rounded-t' : ''}`}
          style={{ height: `${height}%`, background: 'var(--viz-1)' }}
        />
      ))}
      {gapsIn(points).map((gap) => (
        <span
          key={gap.start}
          className="absolute inset-y-0 opacity-50"
          style={{ ...place(gap, points.length), backgroundImage: HATCH }}
        />
      ))}
    </div>
  )
})

/** Escurece o que ficou de fora do trecho. */
function Outside({
  selection,
  count
}: {
  selection: RailSelection
  count: number
}): React.JSX.Element {
  const shade = 'pointer-events-none absolute inset-y-0 bg-primary/70'
  return (
    <>
      <span
        className={`${shade} left-0`}
        style={{ width: `${(selection.start / count) * 100}%` }}
      />
      <span
        className={`${shade} right-0`}
        style={{ width: `${((count - 1 - selection.end) / count) * 100}%` }}
      />
    </>
  )
}

const EDGE_NAME: Record<RailEdge, string> = { start: 'Começo do trecho', end: 'Fim do trecho' }

/** A ponta do trecho: fica do lado de fora, para as duas nunca se cobrirem. */
function Handle({
  edge,
  selection,
  series,
  onPointerDown,
  onKeyDown
}: {
  edge: RailEdge
  selection: RailSelection
  series: ApmSeries
  onPointerDown: (e: React.PointerEvent) => void
  onKeyDown: (e: React.KeyboardEvent) => void
}): React.JSX.Element {
  const count = series.points.length
  const isStart = edge === 'start'
  const position = isStart
    ? { right: `${100 - (selection.start / count) * 100}%` }
    : { left: `${((selection.end + 1) / count) * 100}%` }
  const time = series.points[selection[edge]]?.at
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={EDGE_NAME[edge]}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={selection[edge]}
      aria-valuetext={formatWhen(time)}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      style={position}
      className={`focus-ring absolute inset-y-0 flex w-6 cursor-ew-resize touch-none items-center rounded ${isStart ? 'justify-end' : 'justify-start'}`}
    >
      <span className="h-full w-1 rounded-full bg-brand" />
    </div>
  )
}

function Axis({ series }: { series: ApmSeries }): React.JSX.Element {
  const label = pointLabelFor(series.from, series.to)
  const middle = new Date((Date.parse(series.from) + Date.parse(series.to)) / 2).toISOString()
  return (
    <div
      aria-hidden="true"
      className="flex justify-between pt-1 text-ds-xs text-muted tabular-nums"
    >
      <span>{label(series.from)}</span>
      <span>{label(middle)}</span>
      <span>{label(series.to)}</span>
    </div>
  )
}

function Legend({ series }: { series: ApmSeries }): React.JSX.Element {
  const hasGap = series.points.some((p) => p.minutes <= 0)
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-ds-xs text-muted">
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-3 rounded"
          style={{ background: 'var(--viz-1)' }}
        />
        Pedidos por minuto (a barra mais alta é {formatRate(railTop(series.points))})
      </li>
      {hasGap && (
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded border border-subtle"
            style={{ backgroundImage: HATCH }}
          />
          Sem medição (servidor desligado ou reiniciando)
        </li>
      )}
    </ul>
  )
}
