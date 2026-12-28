// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/envios/apoio.ts): mantenha os dois iguais.
import type { ApoioSupporter } from '../../api/envios/apoio'

export type ApoioSortKey = 'position' | 'total' | 'last' | 'name'

export interface ApoioSort {
  key: ApoioSortKey
  desc: boolean
}

export const DEFAULT_SORT: ApoioSort = { key: 'position', desc: false }

/** O sentido em que cada coluna começa: valor e data, do maior; o resto, do menor. */
const STARTS_DESC: Record<ApoioSortKey, boolean> = { position: false, total: true, last: true, name: false }

export function nextSort(current: ApoioSort, key: ApoioSortKey): ApoioSort {
  return current.key === key ? { key, desc: !current.desc } : { key, desc: STARTS_DESC[key] }
}

export function supporterName(s: ApoioSupporter): string {
  return s.display_name || s.username
}

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

const COMPARE: Record<ApoioSortKey, (a: ApoioSupporter, b: ApoioSupporter) => number> = {
  position: (a, b) => a.position - b.position,
  total: (a, b) => a.total_cents - b.total_cents || b.position - a.position,
  last: (a, b) => Date.parse(a.last_at) - Date.parse(b.last_at),
  name: (a, b) => fold(supporterName(a)).localeCompare(fold(supporterName(b)), 'pt-BR')
}

/** A lista como a tabela mostra: filtrada pela busca e ordenada. */
export function visibleSupporters(list: ApoioSupporter[], query: string, sort: ApoioSort): ApoioSupporter[] {
  const q = fold(query.trim())
  const found = q ? list.filter((s) => fold(`${s.display_name} ${s.username}`).includes(q)) : list
  const cmp = COMPARE[sort.key]
  return [...found].sort((a, b) => (sort.desc ? cmp(b, a) : cmp(a, b)))
}
