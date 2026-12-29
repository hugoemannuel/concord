import { useCallback, useEffect, useState } from 'react'
import {
  cancelAdminMatch,
  deleteAdminMatch,
  fetchAdminMatchDetail,
  fetchAdminMatches,
  type AdminMatchDetail,
  type AdminMatchRow
} from '../api/adminSalinhas'

export interface UseAdminSalinhasList {
  items: AdminMatchRow[]
  hasMore: boolean
  status: 'loading' | 'ready' | 'error'
  loadingMore: boolean
  reload: () => void
  loadMore: () => void
  markCancelled: (id: string) => void
  remove: (id: string) => void
}

export function useAdminSalinhasList(q: string, statusFilter: string, kindFilter: string): UseAdminSalinhasList {
  const [items, setItems] = useState<AdminMatchRow[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadingMore, setLoadingMore] = useState(false)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      setStatus('loading')
      setPage(1)
      void fetchAdminMatches({ q, status: statusFilter, kind: kindFilter, page: 1 })
        .then((res) => {
          if (!active) return
          setItems(res.items)
          setHasMore(res.has_more)
          setStatus('ready')
        })
        .catch(() => {
          if (!active) return
          setStatus('error')
        })
    }, 200)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [q, statusFilter, kindFilter, nonce])

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return
    const nextPage = page + 1
    setLoadingMore(true)
    void fetchAdminMatches({ q, status: statusFilter, kind: kindFilter, page: nextPage })
      .then((res) => {
        setItems((prev) => [...prev, ...res.items])
        setHasMore(res.has_more)
        setPage(nextPage)
      })
      .finally(() => setLoadingMore(false))
  }, [q, statusFilter, kindFilter, page, hasMore, loadingMore])

  const markCancelled = useCallback((id: string) => {
    setItems((prev) => prev.map((row) => (row.id === id ? { ...row, status: 'cancelled' } : row)))
  }, [])

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((row) => row.id !== id))
  }, [])

  return { items, hasMore, status, loadingMore, reload, loadMore, markCancelled, remove }
}

export function useAdminMatchDetail(
  id: string,
  onCancelled: (id: string) => void,
  onDeleted: (id: string) => void
): {
  detail: AdminMatchDetail | null
  status: 'loading' | 'ready' | 'error'
  busy: boolean
  error: string | null
  reload: () => void
  cancel: (motivo: string, apagarPosts: boolean) => Promise<boolean>
  remove: (motivo: string) => Promise<boolean>
} {
  const [detail, setDetail] = useState<AdminMatchDetail | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setStatus('loading')
    setError(null)
    void fetchAdminMatchDetail(id)
      .then((res) => {
        if (!active) return
        setDetail(res)
        setStatus('ready')
      })
      .catch(() => {
        if (!active) return
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [id, nonce])

  const cancel = useCallback(
    async (motivo: string, apagarPosts: boolean): Promise<boolean> => {
      setBusy(true)
      setError(null)
      try {
        await cancelAdminMatch(id, { motivo, apagar_posts: apagarPosts })
        onCancelled(id)
        reload()
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível cancelar a partida.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [id, onCancelled, reload]
  )

  const remove = useCallback(
    async (motivo: string): Promise<boolean> => {
      setBusy(true)
      setError(null)
      try {
        await deleteAdminMatch(id, { motivo })
        onDeleted(id)
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível apagar a partida.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [id, onDeleted]
  )

  return { detail, status, busy, error, reload, cancel, remove }
}
