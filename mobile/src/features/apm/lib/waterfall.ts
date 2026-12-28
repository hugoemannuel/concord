// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/waterfall.ts): mantenha os dois iguais.
import type { ApmSpan } from '../api/apmTypes'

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

/** A mesma consulta tantas vezes num pedido é repetição (N+1), como no servidor. */
export const REPEATED_MIN = 3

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
    existing.isRepeated = existing.count >= REPEATED_MIN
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
