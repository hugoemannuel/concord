import { describe, expect, it } from 'vitest'
import type { ApmSpan } from '../api/apmTypes'
import { buildRootAppSegments, buildWaterfallRows } from './waterfall'

const spans: ApmSpan[] = [
  {
    kind: 'db',
    name: 'SELECT FROM devices',
    sql: 'SELECT * FROM devices WHERE id = $1',
    offset_ms: 10,
    duration_ms: 15
  },
  {
    kind: 'db',
    name: 'SELECT FROM devices',
    sql: 'SELECT * FROM devices WHERE id = $1',
    offset_ms: 35,
    duration_ms: 20,
    error: true
  },
  { kind: 'other', name: 'POST api', offset_ms: 60, duration_ms: 10 }
]

describe('waterfall', () => {
  it('condensa queries SQL repetidas e preserva todos os spans sem condensar', () => {
    const raw = buildWaterfallRows(spans, false)
    expect(raw).toHaveLength(3)
    expect(raw[0].isRepeated).toBe(false)

    const condensed = buildWaterfallRows(spans, true)
    expect(condensed).toHaveLength(2)
    expect(condensed[0].count).toBe(2)
    expect(condensed[0].selfMs).toBe(35)
    expect(condensed[0].hasError).toBe(true)
    // Duas vezes ainda não é N+1; a partir de três, sim (igual ao servidor).
    expect(condensed[0].isRepeated).toBe(false)
    expect(buildWaterfallRows([...spans, spans[0]], true)[0].isRepeated).toBe(true)
    expect(condensed[0].segments).toHaveLength(2)
  })

  it('calcula os segmentos ativos de App na linha raiz', () => {
    const segs = buildRootAppSegments(100, spans)
    expect(segs).toEqual([
      { offsetMs: 0, durationMs: 10 },
      { offsetMs: 25, durationMs: 10 },
      { offsetMs: 55, durationMs: 5 },
      { offsetMs: 70, durationMs: 30 }
    ])
  })
})
