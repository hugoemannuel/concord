import { useCallback, useEffect, useRef, useState } from 'react'
import { listChannelTopics, type Topic, type TopicListStatus } from '../api/topics'
import { useTopicStore } from '../store/topicStore'

export interface TopicPages {
  topics: Topic[]
  loading: boolean
  failed: boolean
  hasMore: boolean
  loadMore: () => void
}

/**
 * A lista de tópicos de um canal (ativos ou arquivados), página a página. Guarda
 * só os ids: cada item vem do store, já com o que os eventos mudaram.
 */
export function useTopicPages(channelId: string, status: TopicListStatus): TopicPages {
  const byId = useTopicStore((s) => s.byId)
  const [ids, setIds] = useState<string[]>([])
  const [cursor, setCursor] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const seq = useRef(0)

  const load = useCallback(
    async (from?: string): Promise<void> => {
      const mine = ++seq.current
      setLoading(true)
      setFailed(false)
      try {
        const page = await listChannelTopics(channelId, status, from)
        if (mine !== seq.current) return
        useTopicStore.getState().receive(...page.topics)
        const found = page.topics.map((topic) => topic.id)
        setIds((known) => (from ? [...new Set([...known, ...found])] : found))
        setCursor(page.next_cursor)
      } catch {
        if (mine === seq.current) setFailed(true)
      } finally {
        if (mine === seq.current) setLoading(false)
      }
    },
    [channelId, status]
  )

  useEffect(() => {
    setIds([])
    setCursor(undefined)
    void load()
    return () => {
      seq.current++
    }
  }, [load])

  return {
    topics: ids.flatMap((id) => byId[id] ?? []),
    loading,
    failed,
    hasMore: cursor !== undefined && cursor !== '',
    loadMore: () => void load(cursor)
  }
}
