import { describe, expect, it } from 'vitest'
import type { ApmSeries, TimelinePoint } from '../api/apmTypes'
import {
  between,
  gapsIn,
  indexAt,
  moveEdge,
  pickAround,
  pointReading,
  railHeights,
  selectionLabel,
  selectionOf,
  zoomOf
} from './timeRail'

const point = (minute: number, change: Partial<TimelinePoint> = {}): TimelinePoint => ({
  at: new Date(Date.UTC(2026, 11, 27, 10, minute)).toISOString(),
  p50_ms: 1,
  p95_ms: 2,
  rate: 10,
  count: 50,
  errors: 0,
  errors_5xx: 0,
  db_share_pct: 0,
  minutes: 5,
  ...change
})

const series: ApmSeries = {
  from: '2026-12-27T10:00:00Z',
  to: '2026-12-27T10:28:00Z',
  bucket_minutes: 5,
  points: [0, 5, 10, 15, 20, 25].map((m) => point(m))
}

describe('linha do tempo', () => {
  it('acha o ponto embaixo do ponteiro sem sair das pontas', () => {
    expect([-1, 0, 0.5, 1, 2].map((f) => indexAt(f, 6))).toEqual([0, 0, 3, 5, 5])
    expect(between(4, 1)).toEqual({ start: 1, end: 4 })
  })

  it('um toque escolhe um pedaço visível, também nas pontas', () => {
    expect(pickAround(3, 6)).toEqual({ start: 3, end: 3 })
    expect(pickAround(84, 168)).toEqual({ start: 81, end: 87 })
    expect(pickAround(0, 168)).toEqual({ start: 0, end: 6 })
    expect(pickAround(167, 168)).toEqual({ start: 161, end: 167 })
  })

  it('vai e volta entre pontos e trecho da URL', () => {
    const zoom = zoomOf(series, { start: 1, end: 2 })
    expect(zoom).toEqual({ from: '2026-12-27T10:05:00Z', to: '2026-12-27T10:15:00Z' })
    expect(selectionOf(series, zoom)).toEqual({ start: 1, end: 2 })
  })

  it('o período inteiro não é um trecho', () => {
    expect(zoomOf(series, { start: 0, end: 5 })).toBeNull()
    expect(selectionOf(series, null)).toEqual({ start: 0, end: 5 })
    expect(selectionOf({ ...series, points: [] }, null)).toEqual({ start: 0, end: 0 })
    expect(zoomOf({ ...series, points: [] }, { start: 0, end: 0 })).toBeNull()
  })

  it('trecho fora do período fica preso nas pontas', () => {
    const zoom = { from: '2026-12-27T08:00:00Z', to: '2026-12-27T10:07:00Z' }
    expect(selectionOf(series, zoom)).toEqual({ start: 0, end: 1 })
    expect(
      selectionOf(series, { from: '2026-12-27T20:00:00Z', to: '2026-12-27T21:00:00Z' })
    ).toEqual({ start: 5, end: 5 })
  })

  it('as setas andam uma ponta sem cruzar a outra', () => {
    const sel = { start: 2, end: 3 }
    expect(moveEdge(sel, 'start', 'ArrowLeft', 6)).toEqual({ start: 1, end: 3 })
    expect(moveEdge(sel, 'start', 'End', 6)).toEqual({ start: 3, end: 3 })
    expect(moveEdge(sel, 'end', 'ArrowRight', 6)).toEqual({ start: 2, end: 4 })
    expect(moveEdge(sel, 'end', 'Home', 6)).toEqual({ start: 2, end: 2 })
    expect(moveEdge(sel, 'end', 'PageUp', 6)).toEqual({ start: 2, end: 4 })
    expect(moveEdge(sel, 'end', 'Tab', 6)).toBeNull()
  })

  // Era o defeito da "Janela": trecho sem coleta não aparecia, e o que sobrava
  // esticava para ocupar a largura toda.
  it('mostra o eixo inteiro, com o que não foi medido marcado à parte', () => {
    const off = { minutes: 0, rate: 0 }
    const points = [
      point(0),
      point(5, off),
      point(10, off),
      point(15, { rate: 0 }),
      point(20, { rate: 0.01 }),
      point(25, off)
    ]
    expect(railHeights(points)).toEqual([100, 0, 0, 0, 4, 0])
    expect(gapsIn(points)).toEqual([
      { start: 1, end: 2 },
      { start: 5, end: 5 }
    ])
    expect(railHeights([point(0, off)])).toEqual([0])
  })

  it('lê o ponto em texto', () => {
    const points = [point(0, { errors_5xx: 2 }), point(5, { minutes: 0 })]
    const s = { ...series, points }
    expect(pointReading(s, 0)).toMatch(/ a .*: 10 por min, 2 com falha$/)
    expect(pointReading(s, 1)).toMatch(/: sem medição$/)
    expect(pointReading(s, 9)).toBe('')
    expect(selectionLabel({ ...series, points: [] }, { start: 0, end: 0 })).toBe('')
  })
})
