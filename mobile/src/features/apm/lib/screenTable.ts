// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/screenTable.ts): mantenha os dois iguais.
// Colunas da tabela de telas. Puro.
import type { RenderScreenRow } from '../api/apmTypes'
import { screenName } from './apmNames'
import { parseSort, sortRows, type TableSort } from './tableSort'

export type ScreenSortKey = 'tela' | 'desenhos' | 'p50' | 'p95' | 'engasgos' | 'memo'

export const SCREEN_SORT_KEYS: readonly ScreenSortKey[] = [
  'tela',
  'desenhos',
  'p50',
  'p95',
  'engasgos',
  'memo'
]
export const DEFAULT_SCREEN_SORT: TableSort<ScreenSortKey> = { key: 'engasgos', dir: 'desc' }

/** A parte dos desenhos que passou de 16 ms (o servidor manda a conta sem casas). */
export const slowShare = (r: Pick<RenderScreenRow, 'renders' | 'slow_renders'>): number =>
  r.renders > 0 ? (r.slow_renders / r.renders) * 100 : 0

const VALUE: Record<ScreenSortKey, (row: RenderScreenRow) => number | string> = {
  tela: (r) => screenName(r.screen),
  desenhos: (r) => r.renders,
  p50: (r) => r.typical_ms,
  p95: (r) => r.problem_ms,
  engasgos: slowShare,
  memo: (r) => r.memo_saved_pct
}

export function sortedScreens(rows: RenderScreenRow[], sort: string): RenderScreenRow[] {
  const { key, dir } = parseSort(sort, SCREEN_SORT_KEYS, DEFAULT_SCREEN_SORT)
  return sortRows(rows, VALUE[key], dir)
}
