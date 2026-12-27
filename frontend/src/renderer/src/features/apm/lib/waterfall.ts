import type { ApmSpan, EndpointRow } from '../api/apm'

export interface SpanSegment {
  offsetMs: number
  durationMs: number
  error?: boolean
}

export interface WaterfallRow {
  id: string
  kind: 'db' | 'app' | 'other'
  label: string
  sql?: string
  count: number
  selfMs: number
  segments: SpanSegment[]
  hasError: boolean
  isRepeated: boolean
}

export type EndpointSortKey = 'agony' | 'problem' | 'typical' | 'popularity' | 'route'
export type SortDir = 'asc' | 'desc'

/**
 * Converte spans brutos em linhas para a Sequência de Eventos (estilo Skylight).
 * Com condense=true, agrupa queries SQL repetidas (N+1) numa única linha com
 * múltiplos segmentos posicionados no tempo.
 */
export function buildWaterfallRows(spans: ApmSpan[], condense: boolean): WaterfallRow[] {
  if (!condense) {
    return spans.map((s, idx) => ({
      id: `${idx}-${s.name}`,
      kind: s.kind,
      label: s.name,
      sql: s.sql,
      count: 1,
      selfMs: s.duration_ms,
      segments: [{ offsetMs: s.offset_ms, durationMs: s.duration_ms, error: s.error }],
      hasError: Boolean(s.error),
      isRepeated: false
    }))
  }
  const rows: WaterfallRow[] = []
  const bySql = new Map<string, WaterfallRow>()
  spans.forEach((s, idx) => {
    const key = s.kind === 'db' && s.sql ? s.sql : ''
    if (!key) {
      rows.push({
        id: `${idx}-${s.name}`,
        kind: s.kind,
        label: s.name,
        sql: s.sql,
        count: 1,
        selfMs: s.duration_ms,
        segments: [{ offsetMs: s.offset_ms, durationMs: s.duration_ms, error: s.error }],
        hasError: Boolean(s.error),
        isRepeated: false
      })
      return
    }
    const existing = bySql.get(key)
    if (!existing) {
      const row: WaterfallRow = {
        id: `sql-${idx}`,
        kind: 'db',
        label: s.name,
        sql: s.sql,
        count: 1,
        selfMs: s.duration_ms,
        segments: [{ offsetMs: s.offset_ms, durationMs: s.duration_ms, error: s.error }],
        hasError: Boolean(s.error),
        isRepeated: false
      }
      bySql.set(key, row)
      rows.push(row)
      return
    }
    existing.count++
    existing.selfMs += s.duration_ms
    existing.hasError = existing.hasError || Boolean(s.error)
    existing.isRepeated = existing.count >= 2
    existing.segments.push({ offsetMs: s.offset_ms, durationMs: s.duration_ms, error: s.error })
  })
  return rows
}

/** Calcula os segmentos ativos de App (espaços fora de DB/Outros) na linha raiz. */
export function buildRootAppSegments(totalMs: number, spans: ApmSpan[]): SpanSegment[] {
  const safeTotal = Math.max(totalMs, 0.1)
  const intervals = spans
    .filter((s) => s.duration_ms > 0)
    .map((s) => ({
      start: Math.max(0, Math.min(safeTotal, s.offset_ms)),
      end: Math.max(0, Math.min(safeTotal, s.offset_ms + s.duration_ms))
    }))
    .sort((a, b) => a.start - b.start)

  const segments: SpanSegment[] = []
  let cursor = 0
  for (const iv of intervals) {
    if (iv.start > cursor) {
      segments.push({ offsetMs: cursor, durationMs: iv.start - cursor })
    }
    if (iv.end > cursor) cursor = iv.end
  }
  if (safeTotal > cursor) {
    segments.push({ offsetMs: cursor, durationMs: safeTotal - cursor })
  }
  return segments
}

export function filterAndSortEndpoints(
  rows: EndpointRow[],
  query: string,
  sortKey: EndpointSortKey,
  sortDir: SortDir
): EndpointRow[] {
  const needle = query.trim().toLowerCase()
  const filtered = needle
    ? rows.filter(
        (r) =>
          r.route.toLowerCase().includes(needle) ||
          r.response_kind.toLowerCase().includes(needle)
      )
    : [...rows]

  const factor = sortDir === 'asc' ? 1 : -1
  filtered.sort((a, b) => {
    switch (sortKey) {
      case 'route':
        return a.route.localeCompare(b.route) * factor
      case 'typical':
        return (a.typical_ms - b.typical_ms) * factor
      case 'problem':
        return (a.problem_ms - b.problem_ms) * factor
      case 'popularity':
        return (a.requests - b.requests) * factor
      case 'agony':
      default:
        return (a.agony - b.agony || a.total_ms - b.total_ms) * factor
    }
  })
  return filtered
}
