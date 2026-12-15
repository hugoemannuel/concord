import { useCallback, useEffect, useRef, useState } from 'react'
import { pageFailed, pageLoaded, startMore, startSearch, type Paged } from '../lib/paging'

export interface PageResult<T> {
  items: T[]
  hasMore: boolean
}

/** Uma página: a busca, o número dela e o que já está na lista (para cursor). */
export type FetchPage<T> = (term: string, page: number, loaded: T[]) => Promise<PageResult<T>>

/** A lista guardada e a busca (com a versão do "tentar de novo") a que ela pertence. */
interface Held<T> {
  key: string
  list: Paged<T>
}

/**
 * Lista com "Carregar mais" que recomeça quando `term` muda. `fetchPage` deve
 * ser estável (função do módulo).
 */
export function usePagedList<T extends { id: string | number }>(
  fetchPage: FetchPage<T>,
  term: string
): { list: Paged<T>; loadMore: () => void; reload: () => void } {
  const [version, setVersion] = useState(0)
  const key = `${version}:${term}`
  const [held, setHeld] = useState<Held<T> | null>(null)
  // A busca mudou e a resposta ainda não veio: a lista nova, carregando.
  const list = held?.key === key ? held.list : startSearch<T>(term)
  const latest = useRef({ key, list })
  useEffect(() => {
    latest.current = { key, list }
  })

  useEffect(() => {
    let cancelled = false
    const fresh = startSearch<T>(term)
    fetchPage(term, 1, []).then(
      (r) => !cancelled && setHeld({ key, list: pageLoaded(fresh, term, 1, r.items, r.hasMore) }),
      () => !cancelled && setHeld({ key, list: pageFailed(fresh, term, 1) })
    )
    return () => {
      cancelled = true
    }
  }, [fetchPage, term, key])

  const loadMore = useCallback(() => {
    const { key: k, list: s } = latest.current
    if (startMore(s) === s) return
    const page = s.page + 1
    const update = (next: (cur: Paged<T>) => Paged<T>): void =>
      setHeld((h) => (h?.key === k ? { key: k, list: next(h.list) } : h))
    update(startMore)
    fetchPage(s.term, page, s.items).then(
      (r) => update((cur) => pageLoaded(cur, s.term, page, r.items, r.hasMore)),
      () => update((cur) => pageFailed(cur, s.term, page))
    )
  }, [fetchPage])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { list, loadMore, reload }
}
