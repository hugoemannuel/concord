import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNow } from '../../disappearing/hooks/useNow'
import { listTopics, type Topic, type TopicStatus } from '../api/topics'
import { isArchivedNow, mergeTopics } from '../lib/topicList'
import { useTopicsStore } from '../store/topicsStore'

type ListStatus = 'loading' | 'ready' | 'error'

/** Os tópicos do canal numa situação (ativos ou arquivados), em páginas; o que muda ao vivo entra e sai sozinho. */
export function useTopicList(channelId: string, status: TopicStatus) {
  const [loaded, setLoaded] = useState<Topic[]>([])
  const [cursor, setCursor] = useState<string | undefined>()
  const [state, setState] = useState<ListStatus>('loading')
  const byId = useTopicsStore((s) => s.byId)
  const gone = useTopicsStore((s) => s.gone)
  const now = useNow(30_000)
  const wanted = useRef('')

  const fetchPage = useCallback(
    async (from?: string) => {
      const key = `${channelId}:${status}`
      wanted.current = key
      setState('loading')
      try {
        const page = await listTopics(channelId, status, from)
        if (wanted.current !== key) return
        setLoaded((current) => (from ? [...current, ...page.topics] : page.topics))
        setCursor(page.next_cursor)
        setState('ready')
      } catch {
        if (wanted.current === key) setState('error')
      }
    },
    [channelId, status]
  )

  useEffect(() => {
    setLoaded([])
    setCursor(undefined)
    void fetchPage()
  }, [fetchPage])

  const topics = useMemo(() => {
    const known = Object.values(byId).filter((t) => t.parent_id === channelId)
    // Dos arquivados, só os que a lista trouxe: o store não conhece todos, e um solto no meio enganaria a ordem.
    const live = status === 'active' ? known : loaded.flatMap((t) => byId[t.id] ?? [])
    return mergeTopics(loaded, live).filter((t) => !gone[t.id] && isArchivedNow(t, now) === (status === 'archived'))
  }, [loaded, byId, gone, channelId, status, now])

  return { topics, state, retry: () => void fetchPage(), loadMore: cursor ? () => void fetchPage(cursor) : null }
}
