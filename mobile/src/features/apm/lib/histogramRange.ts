// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/histogramRange.ts): mantenha os dois iguais.
import type { ApmTrace, HistogramBar } from '../api/apmTypes'

export type RangePreset = 'all' | 'fastest' | 'slowest'

export interface IndexSelection {
  start: number
  end: number
}

export function selectionForPreset(bars: HistogramBar[], preset: RangePreset): IndexSelection {
  if (bars.length === 0) return { start: 0, end: 0 }
  const last = bars.length - 1
  if (preset === 'all') return { start: 0, end: last }
  const cut = Math.max(1, Math.ceil(bars.length * 0.3))
  if (preset === 'fastest') return { start: 0, end: Math.min(last, cut - 1) }
  return { start: Math.max(0, last - cut + 1), end: last }
}

export function toggleBarSelection(
  current: IndexSelection,
  index: number,
  maxIndex: number
): IndexSelection {
  const safeIdx = Math.max(0, Math.min(maxIndex, index))
  if (current.start === safeIdx && current.end === safeIdx) {
    return { start: 0, end: maxIndex }
  }
  if (safeIdx < current.start) return { start: safeIdx, end: current.end }
  if (safeIdx > current.end) return { start: current.start, end: safeIdx }
  return { start: safeIdx, end: safeIdx }
}

export function boundsForSelection(
  bars: HistogramBar[],
  sel: IndexSelection
): { minMs: number; maxMs: number } {
  if (bars.length === 0) return { minMs: 0, maxMs: 0 }
  const s = Math.max(0, Math.min(bars.length - 1, sel.start))
  const e = Math.max(s, Math.min(bars.length - 1, sel.end))
  return { minMs: bars[s].min_ms, maxMs: bars[e].max_ms }
}

/** Os exemplos dentro da faixa escolhida (nenhum, se não há exemplo nela). */
export function filterTracesBySelection(
  traces: ApmTrace[],
  bars: HistogramBar[],
  sel: IndexSelection
): ApmTrace[] {
  if (traces.length === 0 || bars.length === 0) return traces
  if (sel.start === 0 && sel.end >= bars.length - 1) return traces
  const { minMs, maxMs } = boundsForSelection(bars, sel)
  return traces.filter((tr) => tr.total_ms >= minMs && (maxMs <= 0 || tr.total_ms <= maxMs))
}

/** Quantos pedidos caíram na faixa escolhida. */
export const countInSelection = (bars: HistogramBar[], sel: IndexSelection): number =>
  bars.slice(sel.start, sel.end + 1).reduce((sum, bar) => sum + bar.count, 0)
