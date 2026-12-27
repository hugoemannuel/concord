import type { HistogramBar } from '../api/apm'
import { formatSegmentRange } from '../lib/apmFormat'
import {
  boundsForSelection,
  selectionForPreset,
  toggleBarSelection,
  type IndexSelection,
  type RangePreset
} from '../lib/histogramRange'
import './apmChart.css'

function HistogramBarButton({
  bar,
  selected,
  maxCount,
  onClick
}: {
  bar: HistogramBar
  selected: boolean
  maxCount: number
  onClick: () => void
}): React.JSX.Element {
  const pct = bar.count > 0 ? Math.max(6, Math.round((bar.count / maxCount) * 100)) : 2
  const fill = selected ? 'var(--apm-hist)' : 'var(--apm-hist-muted)'
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring flex h-full flex-1 flex-col items-center justify-end rounded-t"
      title={`${bar.label}: ${bar.count} ocorrências`}
      aria-label={`Faixa ${bar.label}, ${bar.count} ocorrências`}
      aria-pressed={selected}
    >
      <span
        className="w-full rounded-t transition-opacity"
        style={{ height: `${pct}%`, backgroundColor: fill }}
      />
    </button>
  )
}

/** Histograma clicável de distribuição (estilo 2º e 3º prints do Skylight). */
export function DistributionChart({
  title,
  bars,
  selection,
  onChange
}: {
  title: string
  bars: HistogramBar[]
  selection: IndexSelection
  onChange: (next: IndexSelection) => void
}): React.JSX.Element {
  const maxCount = Math.max(1, ...bars.map((b) => b.count))
  const bounds = boundsForSelection(bars, selection)

  const applyPreset = (preset: RangePreset): void => {
    onChange(selectionForPreset(bars, preset))
  }

  return (
    <section className="apm-chart flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-ds-md font-semibold text-strong">{title}</h3>
          {bars.length > 0 && (
            <span className="text-ds-xs text-muted tabular-nums">
              {formatSegmentRange(bounds.minMs, bounds.maxMs)}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Todos'],
              ['fastest', 'Mais rápidos'],
              ['slowest', 'Mais lentos']
            ] as const
          ).map(([preset, text]) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyPreset(preset)}
              className="focus-ring rounded px-2 py-1 text-ds-xs font-medium text-brand hover:bg-hover"
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {bars.length === 0 ? (
        <p className="py-6 text-center text-ds-sm text-muted">Sem amostras no período.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex h-32 items-end gap-1 rounded-md bg-fg/5 px-2 pt-3 pb-1">
            {bars.map((bar, idx) => (
              <HistogramBarButton
                key={`${bar.label}-${idx}`}
                bar={bar}
                selected={idx >= selection.start && idx <= selection.end}
                maxCount={maxCount}
                onClick={() => onChange(toggleBarSelection(selection, idx, bars.length - 1))}
              />
            ))}
          </div>
          <div className="flex justify-between text-ds-xxs text-muted tabular-nums">
            <span>{bars[0]?.label}</span>
            <span>{bars[Math.floor(bars.length / 2)]?.label}</span>
            <span>{bars[bars.length - 1]?.label}</span>
          </div>
        </div>
      )}
    </section>
  )
}
