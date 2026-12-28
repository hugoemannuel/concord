// Cópia do desktop (frontend/src/renderer/src/features/admin/hooks/usePagedList.ts): mantenha os dois iguais.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  pageFailed,
  pageLoaded,
  patchHeld,
  removeHeld,
  startMore,
  startSearch,
  updateHeld,
  visibleList,
  type Held,
  type Paged
} from '../lib/paging'

export interface PageResult<T> {
  items: T[]
  hasMore: boolean
}

/** Uma página: a busca, o número dela e o que já está na lista (para cursor). */
export type FetchPage<T> = (term: string, page: number, loaded: T[]) => Promise<PageResult<T>>

export interface PagedListApi<T extends { id: string | number }> {
  list: Paged<T>
  loadMore: () => void
  reload: () => void
  /** Corrige itens já na lista sem buscar de novo. */
  patch: (fix: (item: T) => T) => void
  /** Remove um item já na lista sem buscar de novo. */
  remove: (id: T['id']) => void
}

/**
 * Lista com "Carregar mais" que recomeça quando `term` muda. Resposta de uma
 * busca que já não é a atual é descartada (lib/paging). `fetchPage` deve ser
 * estável (função do módulo).
 */
export function usePagedList<T extends { id: string | number }>(
  fetchPage: FetchPage<T>,
  term: string
): PagedListApi<T> {
  const [version, setVersion] = useState(0)
  const key = `${version}:${term}`
  const [held, setHeld] = useState<Held<T> | null>(null)
  const list = visibleList(held, key, term)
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
      setHeld((h) => updateHeld(h, k, next))
    update(startMore)
    fetchPage(s.term, page, s.items).then(
      (r) => update((cur) => pageLoaded(cur, s.term, page, r.items, r.hasMore)),
      () => update((cur) => pageFailed(cur, s.term, page))
    )
  }, [fetchPage])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const patch = useCallback((fix: (item: T) => T) => setHeld((h) => patchHeld(h, fix)), [])
  const remove = useCallback((id: T['id']) => setHeld((h) => removeHeld(h, id)), [])
  return { list, loadMore, reload, patch, remove }
}
