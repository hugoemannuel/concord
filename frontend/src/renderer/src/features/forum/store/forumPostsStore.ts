import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import type { Topic } from '../../topics/api/topics'
import { useTopicStore } from '../../topics/store/topicStore'
import { listPosts, type Post, type PostFilter } from '../api/forum'
import {
  EMPTY_POSTS,
  withNewPost,
  withoutPost,
  withPage,
  withTopicChange,
  type PostList
} from '../lib/postList'

// A lista de posts do fórum que está na tela (um por vez).

interface ForumPostsState {
  /** O fórum na tela: post novo nele não conta como não lido. */
  channelId: string | null
  filter: PostFilter
  list: PostList
  loading: boolean
  failed: boolean
  open: (channelId: string, filter: PostFilter) => Promise<void>
  loadMore: () => Promise<void>
  /** Repete o pedido que falhou (a primeira página ou a seguinte). */
  retry: () => Promise<void>
  close: () => void
  postCreated: (channelId: string, post: Post) => void
  topicChanged: (topic: Topic) => void
  topicGone: (id: string) => void
}

const IDLE = {
  channelId: null,
  filter: { sort: 'activity', tag: '', query: '' } as PostFilter,
  list: EMPTY_POSTS,
  loading: false,
  failed: false
}

let seq = 0

export const useForumPostsStore = create<ForumPostsState>()((set, get) => {
  const fetchPage = async (first: boolean): Promise<void> => {
    const { channelId, filter, list } = get()
    if (!channelId) return
    const mine = ++seq
    const sameSession = sessionGuard()
    set({ loading: true, failed: false })
    try {
      const page = await listPosts(channelId, filter, first ? undefined : list.cursor)
      if (mine !== seq || !sameSession()) return
      useTopicStore.getState().receive(...page.pinned, ...page.posts)
      set((s) => ({ list: withPage(s.list, page, first), loading: false }))
    } catch {
      if (mine === seq) set({ loading: false, failed: true })
    }
  }

  return {
    ...IDLE,
    open: async (channelId, filter) => {
      // Mesma tela pedida de novo (a conexão voltou): a lista fica até a nova chegar.
      const now = get()
      const same = now.channelId === channelId && JSON.stringify(now.filter) === JSON.stringify(filter)
      set({ channelId, filter, list: same ? now.list : EMPTY_POSTS })
      await fetchPage(true)
    },
    loadMore: async () => {
      if (!get().loading && get().list.cursor) await fetchPage(false)
    },
    retry: () => fetchPage(!get().list.cursor),
    close: () => {
      seq++
      set(IDLE)
    },
    postCreated: (channelId, post) => {
      if (channelId === get().channelId) set((s) => ({ list: withNewPost(s.list, post, s.filter) }))
    },
    topicChanged: (topic) => {
      const list = withTopicChange(get().list, topic)
      if (list !== get().list) set({ list })
    },
    topicGone: (id) => {
      const list = withoutPost(get().list, id)
      if (list !== get().list) set({ list })
    }
  }
})
