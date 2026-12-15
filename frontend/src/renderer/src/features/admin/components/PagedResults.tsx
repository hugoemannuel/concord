import type { ReactNode } from 'react'
import type { Paged } from '../lib/paging'
import { LoadError, Loading } from './LoadNotice'
import { LoadMore } from './LoadMore'

/** O estado de uma lista paginada: carregando, erro, vazia ou a lista com "Carregar mais". */
export function PagedResults<T>({
  list,
  empty,
  onRetry,
  onMore,
  children
}: {
  list: Paged<T>
  /** Texto da lista vazia. */
  empty: string
  onRetry: () => void
  onMore: () => void
  children: ReactNode
}): React.JSX.Element {
  if (list.status === 'loading') return <Loading />
  if (list.status === 'error') return <LoadError onRetry={onRetry} />
  if (list.items.length === 0) return <p className="text-ds-sm text-muted">{empty}</p>
  return (
    <>
      {children}
      <LoadMore status={list.status} hasMore={list.hasMore} onMore={onMore} />
    </>
  )
}
