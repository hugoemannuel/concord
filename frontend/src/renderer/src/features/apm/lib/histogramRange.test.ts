import { describe, expect, it } from 'vitest'
import type { ApmTrace, HistogramBar } from '../api/apmTypes'
import {
  boundsForSelection,
  countInSelection,
  filterTracesBySelection,
  selectionForPreset,
  toggleBarSelection
} from './histogramRange'

const bars: HistogramBar[] = [
  { label: '10ms', min_ms: 0, max_ms: 10, count: 5 },
  { label: '50ms', min_ms: 10, max_ms: 50, count: 8 },
  { label: '100ms', min_ms: 50, max_ms: 100, count: 4 },
  { label: '250ms', min_ms: 100, max_ms: 250, count: 2 },
  { label: '250ms+', min_ms: 250, max_ms: 0, count: 1 }
]

describe('histogramRange', () => {
  it('calcula presets all, fastest e slowest', () => {
    expect(selectionForPreset(bars, 'all')).toEqual({ start: 0, end: 4 })
    expect(selectionForPreset(bars, 'fastest')).toEqual({ start: 0, end: 1 })
    expect(selectionForPreset(bars, 'slowest')).toEqual({ start: 3, end: 4 })
    expect(selectionForPreset([], 'all')).toEqual({ start: 0, end: 0 })
  })

  it('alterna faixa clicando em barras e calcula limites', () => {
    expect(toggleBarSelection({ start: 0, end: 4 }, 2, 4)).toEqual({ start: 2, end: 2 })
    expect(toggleBarSelection({ start: 2, end: 2 }, 2, 4)).toEqual({ start: 0, end: 4 })
    expect(toggleBarSelection({ start: 2, end: 2 }, 0, 4)).toEqual({ start: 0, end: 2 })
    expect(toggleBarSelection({ start: 2, end: 2 }, 4, 4)).toEqual({ start: 2, end: 4 })
    expect(boundsForSelection(bars, { start: 1, end: 3 })).toEqual({ minMs: 10, maxMs: 250 })
  })

  it('filtra os exemplos pela faixa escolhida', () => {
    const traces = [
      { id: 1, total_ms: 5 } as ApmTrace,
      { id: 2, total_ms: 80 } as ApmTrace,
      { id: 3, total_ms: 400 } as ApmTrace
    ]
    expect(filterTracesBySelection(traces, bars, { start: 0, end: 4 })).toHaveLength(3)
    expect(filterTracesBySelection(traces, bars, { start: 2, end: 2 }).map((t) => t.id)).toEqual([
      2
    ])
    // Sem exemplo na faixa, nada: antes voltavam todos, como se fossem dela.
    expect(filterTracesBySelection(traces, bars, { start: 1, end: 1 })).toEqual([])
    expect(filterTracesBySelection(traces, bars, { start: 4, end: 4 }).map((t) => t.id)).toEqual([
      3
    ])
  })

  it('conta os pedidos da faixa', () => {
    expect(countInSelection(bars, { start: 0, end: 4 })).toBe(20)
    expect(countInSelection(bars, { start: 3, end: 4 })).toBe(3)
  })
})
