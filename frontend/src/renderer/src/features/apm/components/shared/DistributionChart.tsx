import type { HistogramBar } from '../../api/apmTypes'
import { formatCount, formatSegmentRange } from '../../lib/apmFormat'
import {
  boundsForSelection,
  countInSelection,
  selectionForPreset,
  toggleBarSelection,
  type IndexSelection,
  type RangePreset
} from '../../lib/histogramRange'
import '../../../../shared/ui/chart/chart.css'

const PRESETS: [RangePreset, string][] = [
  ['all', 'Todos'],
  ['fastest', 'Mais rápidos'],
  ['slowest', 'Mais lentos']
]

interface DistributionChartProps {
  bars: HistogramBar[]
  /** O que cada barra conta ("pedidos", "desenhos"). */
  unit: string
  selection: IndexSelection
  onChange: (next: IndexSelection) => void
}

/** Quantos levaram quanto tempo. Clicar nas barras escolhe uma faixa. */
export function DistributionChart({
  bars,
  unit,
  selection,
  onChange
}: DistributionChartProps): React.JSX.Element {
  const max = Math.max(1, ...bars.map((b) => b.count))
  const bounds = boundsForSelection(bars, selection)
  return (
    <div className="data-chart flex min-w-0 flex-col gap-2 rounded-lg bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-ds-sm text-muted">
          <span className="font-medium text-strong tabular-nums">
            {formatCount(countInSelection(bars, selection))}
          </span>{' '}
          {unit} de {formatSegmentRange(bounds.minMs, bounds.maxMs)}
        </p>
        <div role="group" aria-label="Faixa de tempo" className="flex flex-wrap gap-1">
          {PRESETS.map(([preset, text]) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(selectionForPreset(bars, preset))}
              className="focus-ring min-h-10 cursor-pointer rounded px-2 text-ds-sm font-medium text-brand hover:bg-hover sm:min-h-8"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="flex h-32 items-stretch border-b border-normal">
        {bars.map((bar, i) => (
          <DistributionBar
            key={bar.label}
            bar={bar}
            unit={unit}
            height={(bar.count / max) * 100}
            selected={i >= selection.start && i <= selection.end}
            onClick={() => onChange(toggleBarSelection(selection, i, bars.length - 1))}
          />
        ))}
      </div>
      <div aria-hidden="true" className="flex justify-between text-ds-xs text-muted tabular-nums">
        {[0, Math.floor((bars.length - 1) / 2), bars.length - 1].map((i) => (
          <span key={i}>{formatSegmentRange(bars[i]?.min_ms ?? 0, bars[i]?.max_ms ?? 0)}</span>
        ))}
      </div>
    </div>
  )
}

function DistributionBar({
  bar,
  unit,
  height,
  selected,
  onClick
}: {
  bar: HistogramBar
  unit: string
  height: number
  selected: boolean
  onClick: () => void
}): React.JSX.Element {
  const name = `${formatSegmentRange(bar.min_ms, bar.max_ms)}: ${formatCount(bar.count)} ${unit}`
  return (
    <button
      type="button"
      onClick={onClick}
      title={name}
      aria-label={name}
      aria-pressed={selected}
      className="focus-ring-inset flex min-w-0 flex-1 cursor-pointer items-end px-px hover:bg-fg/5"
    >
      <span
        className={`w-full rounded-t ${selected ? '' : 'opacity-35'}`}
        // Faixa com um pedido só ainda aparece.
        style={{
          height: bar.count > 0 ? `${Math.max(3, height)}%` : 0,
          background: 'var(--viz-1)'
        }}
      />
    </button>
  )
}
