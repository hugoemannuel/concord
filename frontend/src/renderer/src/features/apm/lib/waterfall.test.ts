import { describe, expect, it } from 'vitest'
import type { ApmSpan, EndpointRow } from '../api/apm'
import { buildRootAppSegments, buildWaterfallRows, filterAndSortEndpoints } from './waterfall'

const spans: ApmSpan[] = [
  { kind: 'db', name: 'SELECT FROM devices', sql: 'SELECT * FROM devices WHERE id = $1', offset_ms: 10, duration_ms: 15 },
  { kind: 'db', name: 'SELECT FROM devices', sql: 'SELECT * FROM devices WHERE id = $1', offset_ms: 35, duration_ms: 20, error: true },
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
    expect(condensed[0].isRepeated).toBe(true)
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

  it('filtra e ordena endpoints', () => {
    const rows: EndpointRow[] = [
      {
        route: 'GET /b', response_kind: 'json', requests: 10, errors: 0,
        typical_ms: 20, problem_ms: 100, max_ms: 200, avg_ms: 30, avg_queries: 1,
        db_share_pct: 50, n_plus_one_pct: 0, has_n_plus_one: false, popularity: 2, agony: 2, total_ms: 300
      },
      {
        route: 'GET /a', response_kind: 'error', requests: 50, errors: 2,
        typical_ms: 80, problem_ms: 500, max_ms: 900, avg_ms: 100, avg_queries: 4,
        db_share_pct: 70, n_plus_one_pct: 50, has_n_plus_one: true, popularity: 5, agony: 4, total_ms: 5000
      }
    ]
    expect(filterAndSortEndpoints(rows, 'error', 'agony', 'desc')).toHaveLength(1)
    expect(filterAndSortEndpoints(rows, '', 'route', 'asc')[0].route).toBe('GET /a')
    expect(filterAndSortEndpoints(rows, '', 'typical', 'desc')[0].route).toBe('GET /a')
    expect(filterAndSortEndpoints(rows, '', 'problem', 'asc')[0].route).toBe('GET /b')
    expect(filterAndSortEndpoints(rows, '', 'popularity', 'desc')[0].route).toBe('GET /a')
  })
})
