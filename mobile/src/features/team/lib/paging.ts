// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/paging.ts): mantenha os dois iguais.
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

/** Os itens da página que ainda não estão na lista. */
function fresh<T extends { id: string | number }>(items: T[], next: T[]): T[] {
  const seen = new Set(items.map((i) => i.id))
  return next.filter((i) => !seen.has(i.id))
}

/**
 * Soma a página à lista. Página que não traz ninguém novo encerra o "Carregar
 * mais" (o servidor repete a última quando passa do limite de páginas).
 */
export function pageLoaded<T extends { id: string | number }>(
  s: Paged<T>,
  term: string,
  page: number,
  items: T[],
  hasMore: boolean
): Paged<T> {
  if (s.term !== term) return s
  if (page === 1) return { term, page, items, hasMore, status: 'ready' }
  const added = fresh(s.items, items)
  return {
    term,
    page,
    items: [...s.items, ...added],
    hasMore: hasMore && added.length > 0,
    status: 'ready'
  }
}

export function pageFailed<T>(s: Paged<T>, term: string, page: number): Paged<T> {
  if (s.term !== term) return s
  return { ...s, status: page === 1 ? 'error' : 'more-error' }
}

/** A lista guardada e a busca (com a versão do "tentar de novo") a que ela pertence. */
export interface Held<T> {
  key: string
  list: Paged<T>
}

/** O que mostrar: a lista guardada, se é da busca atual; senão a nova, carregando. */
export function visibleList<T>(held: Held<T> | null, key: string, term: string): Paged<T> {
  return held !== null && held.key === key ? held.list : startSearch<T>(term)
}

/** Aplica a resposta só se a lista guardada ainda é da busca que pediu (a velha é descartada). */
export function updateHeld<T>(
  held: Held<T> | null,
  key: string,
  next: (list: Paged<T>) => Paged<T>
): Held<T> | null {
  return held !== null && held.key === key ? { key, list: next(held.list) } : held
}

/** Corrige itens da lista guardada (ex.: a linha da conta depois de uma ação). */
export function patchHeld<T>(held: Held<T> | null, fix: (item: T) => T): Held<T> | null {
  return held === null ? null : { ...held, list: { ...held.list, items: held.list.items.map(fix) } }
}

/** Remove um item da lista guardada (ex.: servidor apagado pelo painel). */
export function removeHeld<T extends { id: string | number }>(
  held: Held<T> | null,
  id: T['id']
): Held<T> | null {
  return held === null
    ? null
    : { ...held, list: { ...held.list, items: held.list.items.filter((i) => i.id !== id) } }
}
