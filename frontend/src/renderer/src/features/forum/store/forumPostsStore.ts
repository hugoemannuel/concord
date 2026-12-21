import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import type { Topic } from '../../topics/api/topics'
import { useTopicStore } from '../../topics/store/topicStore'
import { listPosts, type Post, type PostFilter, type PostPage } from '../api/forum'
import {
  EMPTY_POSTS,
  missesPost,
  withNewPost,
  withoutPost,
  withPage,
  withTopicChange,
  type PageMode,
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
  /** Posts com atividade que a parte carregada não alcança mais (ver missesPost). */
  missed: string[]
  open: (channelId: string, filter: PostFilter) => Promise<void>
  loadMore: () => Promise<void>
  /** Repete o pedido que falhou (a primeira página ou a seguinte). */
  retry: () => Promise<void>
  /** Recomeça pela primeira página; a lista de agora fica até ela chegar. */
  refresh: () => Promise<void>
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
  failed: false,
  missed: [] as string[]
}

let seq = 0

export const useForumPostsStore = create<ForumPostsState>()((set, get) => {
  /** O último pedido, para o "Tentar de novo" repetir o mesmo. */
  let lastMode: PageMode = 'replace'
  /** Posts criados com o pedido no ar: a página pode ter saído do servidor antes deles. */
  let arrived: Post[] = []

  const withArrived = (s: ForumPostsState, page: PostPage, mode: PageMode): Partial<ForumPostsState> => {
    const list = arrived.reduce((l, post) => withNewPost(l, post, s.filter), withPage(s.list, page, mode))
    return { list, loading: false, missed: mode === 'next' ? s.missed : [] }
  }

  const fetchPage = async (mode: PageMode): Promise<void> => {
    const { channelId, filter, list } = get()
    if (!channelId) return
    const mine = ++seq
    const sameSession = sessionGuard()
    lastMode = mode
    arrived = []
    set({ loading: true, failed: false })
    try {
      const page = await listPosts(channelId, filter, mode === 'next' ? list.cursor : undefined)
      if (mine !== seq || !sameSession()) return
      useTopicStore.getState().receive(...page.pinned, ...page.posts)
      set((s) => withArrived(s, page, mode))
    } catch {
      if (mine === seq) set({ loading: false, failed: true })
    }
  }

  return {
    ...IDLE,
    open: async (channelId, filter) => {
      // Mesma tela pedida de novo (a conexão voltou): relê sem jogar fora as páginas já vistas.
      const now = get()
      const same = now.channelId === channelId && JSON.stringify(now.filter) === JSON.stringify(filter)
      if (!same) set({ channelId, filter, list: EMPTY_POSTS, missed: [] })
      await fetchPage(same ? 'refresh' : 'replace')
    },
    loadMore: async () => {
      if (!get().loading && get().list.cursor) await fetchPage('next')
    },
    retry: () => fetchPage(lastMode),
    refresh: () => fetchPage('replace'),
    close: () => {
      seq++
      set(IDLE)
    },
    postCreated: (channelId, post) => {
      if (channelId !== get().channelId) return
      arrived.push(post)
      set((s) => ({
        list: withNewPost(s.list, post, s.filter),
        missed: s.missed.filter((id) => id !== post.id)
      }))
    },
    topicChanged: (topic) => {
      const { list, filter, channelId, missed } = get()
      if (topic.parent_id !== channelId) return
      const next = withTopicChange(list, topic)
      if (next !== list) set({ list: next })
      else if (missesPost(list, topic, filter)) set({ missed: [...new Set([...missed, topic.id])] })
    },
    topicGone: (id) =>
      set((s) => ({ list: withoutPost(s.list, id), missed: s.missed.filter((other) => other !== id) }))
  }
})
