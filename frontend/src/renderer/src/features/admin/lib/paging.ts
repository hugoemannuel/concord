// Lista com "Carregar mais" (busca de contas e servidores, auditoria). Funções
// puras de transição; o hook usePagedList cuida dos pedidos.

export type PagedStatus = 'loading' | 'ready' | 'error' | 'more' | 'more-error'

export interface Paged<T> {
  /** A busca (ou o filtro) a que a lista pertence. */
  term: string
  /** A última página carregada. */
  page: number
  items: T[]
  hasMore: boolean
  status: PagedStatus
}

export function startSearch<T>(term: string): Paged<T> {
  return { term, page: 1, items: [], hasMore: false, status: 'loading' }
}

/** Pede a próxima página; sem mais ou carregando, nada muda. */
export function startMore<T>(s: Paged<T>): Paged<T> {
  const idle = s.status === 'ready' || s.status === 'more-error'
  return idle && s.hasMore ? { ...s, status: 'more' } : s
}

function merge<T extends { id: string | number }>(items: T[], next: T[]): T[] {
  const seen = new Set(items.map((i) => i.id))
  return [...items, ...next.filter((i) => !seen.has(i.id))]
}

export function pageLoaded<T extends { id: string | number }>(
  s: Paged<T>,
  term: string,
  page: number,
  items: T[],
  hasMore: boolean
): Paged<T> {
  if (s.term !== term) return s
  const all = page === 1 ? items : merge(s.items, items)
  return { term, page, items: all, hasMore, status: 'ready' }
}

export function pageFailed<T>(s: Paged<T>, term: string, page: number): Paged<T> {
  if (s.term !== term) return s
  return { ...s, status: page === 1 ? 'error' : 'more-error' }
}
