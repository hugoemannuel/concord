import { useCallback, useEffect, useRef, useState } from 'react'
import { listChannelTopics, type Topic, type TopicListStatus, type TopicPage } from '../api/topics'
import { useTopicStore } from '../store/topicStore'

interface PagesState {
  ids: string[]
  cursor?: string
  loading: boolean
  failed: boolean
}

const LOADING: PagesState = { ids: [], loading: true, failed: false }

export interface TopicPages {
  topics: Topic[]
  loading: boolean
  failed: boolean
  hasMore: boolean
  loadMore: () => void
}

/** Junta a página ao que já veio, sem repetir quem mudou de lugar entre uma e outra. */
function withPage(state: PagesState, page: TopicPage): PagesState {
  const ids = [...new Set([...state.ids, ...page.topics.map((topic) => topic.id)])]
  return { ids, cursor: page.next_cursor || undefined, loading: false, failed: false }
}

/** Pede uma página; erro vira null (a tela oferece tentar de novo). */
async function fetchPage(
  channelId: string,
  status: TopicListStatus,
  cursor?: string
): Promise<TopicPage | null> {
  const page = await listChannelTopics(channelId, status, cursor).catch(() => null)
  if (page) useTopicStore.getState().receive(...page.topics)
  return page
}

/**
 * A lista de tópicos de um canal (ativos ou arquivados), página a página. Guarda
 * só os ids: cada item vem do store, já com o que os eventos mudaram.
 */
export function useTopicPages(channelId: string, status: TopicListStatus): TopicPages {
  const byId = useTopicStore((s) => s.byId)
  const [state, setState] = useState<PagesState>(LOADING)
  const seq = useRef(0)

  const load = useCallback(
    async (cursor?: string): Promise<void> => {
      const mine = ++seq.current
      setState((s) => (cursor ? { ...s, loading: true, failed: false } : LOADING))
      const page = await fetchPage(channelId, status, cursor)
      if (mine !== seq.current) return
      setState((s) => (page ? withPage(s, page) : { ...s, loading: false, failed: true }))
    },
    [channelId, status]
  )

  useEffect(() => {
    void load()
    return () => {
      seq.current++
    }
  }, [load])

  const { ids, cursor, loading, failed } = state
  return {
    topics: ids.flatMap((id) => byId[id] ?? []),
    loading,
    failed,
    hasMore: cursor !== undefined,
    loadMore: () => void load(cursor)
  }
}
