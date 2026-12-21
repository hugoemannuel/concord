import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PostFilter, PostPage } from '../api/forum'
import { postFixture as post } from '../lib/postFixture'

const api = vi.hoisted(() => ({ listPosts: vi.fn() }))
vi.mock('../api/forum', () => api)
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 'a', user: { id: 'eu' } }) }
}))
const { useForumPostsStore } = await import('./forumPostsStore')
const { useTopicStore } = await import('../../topics/store/topicStore')

const ALL: PostFilter = { sort: 'activity', tag: '', query: '' }
const store = (): ReturnType<typeof useForumPostsStore.getState> => useForumPostsStore.getState()
const page = (extra: Partial<PostPage> = {}): PostPage => ({ pinned: [], posts: [post()], ...extra })

beforeEach(() => {
  vi.clearAllMocks()
  store().close()
  useTopicStore.getState().reset()
})

describe('forumPostsStore', () => {
  it('abre com a primeira página e guarda os tópicos para as outras telas', async () => {
    api.listPosts.mockResolvedValueOnce(page({ next_cursor: 'c1' }))
    await store().open('f1', ALL)
    expect(store()).toMatchObject({ channelId: 'f1', loading: false, failed: false })
    expect(store().list.posts).toHaveLength(1)
    expect(useTopicStore.getState().byId.p1.name).toBe('Como instalo?')

    api.listPosts.mockResolvedValueOnce(page({ posts: [post({ id: 'p2' })] }))
    await store().loadMore()
    expect(api.listPosts).toHaveBeenLastCalledWith('f1', ALL, 'c1')
    expect(store().list.posts.map((p) => p.id)).toEqual(['p1', 'p2'])
    await store().loadMore()
    expect(api.listPosts).toHaveBeenCalledTimes(2)
  })

  it('trocar o filtro no meio: a resposta velha não vale', async () => {
    let release: (value: PostPage) => void = () => {}
    api.listPosts.mockReturnValueOnce(new Promise((resolve) => (release = resolve)))
    const slow = store().open('f1', ALL)
    api.listPosts.mockResolvedValueOnce(page({ posts: [post({ id: 'novo' })] }))
    await store().open('f1', { ...ALL, sort: 'created' })
    release(page({ posts: [post({ id: 'velho' })] }))
    await slow
    expect(store().list.posts.map((p) => p.id)).toEqual(['novo'])
  })

  it('erro na primeira página; tentar de novo funciona', async () => {
    api.listPosts.mockRejectedValueOnce(new Error('rede'))
    await store().open('f1', ALL)
    expect(store()).toMatchObject({ failed: true, loading: false })
    api.listPosts.mockResolvedValueOnce(page())
    await store().retry()
    expect(store().failed).toBe(false)
    expect(store().list.posts).toHaveLength(1)
  })

  it('eventos só mexem no fórum aberto', async () => {
    api.listPosts.mockResolvedValueOnce(page())
    await store().open('f1', ALL)
    store().postCreated('outro', post({ id: 'x' }))
    store().postCreated('f1', post({ id: 'p2' }))
    store().topicChanged(post({ message_count: 8 }))
    store().topicGone('zz')
    expect(store().list.posts.map((p) => [p.id, p.message_count])).toEqual([['p2', 3], ['p1', 8]])
    store().topicGone('p2')
    expect(store().list.posts).toHaveLength(1)
  })

  it('falhou ao reler com páginas já vistas: tentar de novo pede a primeira, não a seguinte', async () => {
    api.listPosts.mockResolvedValueOnce(page({ next_cursor: 'c1' }))
    await store().open('f1', ALL)
    api.listPosts.mockRejectedValueOnce(new Error('rede'))
    await store().open('f1', ALL)
    expect(store()).toMatchObject({ failed: true })
    expect(store().list.posts).toHaveLength(1)
    api.listPosts.mockResolvedValueOnce(page())
    await store().retry()
    expect(api.listPosts).toHaveBeenLastCalledWith('f1', ALL, undefined)
  })

  it('post criado com a primeira página no ar não some quando ela chega', async () => {
    let release: (value: PostPage) => void = () => {}
    api.listPosts.mockReturnValueOnce(new Promise((resolve) => (release = resolve)))
    const opening = store().open('f1', ALL)
    store().postCreated('f1', post({ id: 'novo' }))
    release(page())
    await opening
    expect(store().list.posts.map((p) => p.id)).toEqual(['novo', 'p1'])
  })

  it('atividade fora do que está carregado: avisa, e atualizar recomeça a lista', async () => {
    api.listPosts.mockResolvedValueOnce(page({ next_cursor: 'c1' }))
    await store().open('f1', ALL)
    const old = post({ id: 'velho', last_activity_at: '2026-12-21T23:00:00Z' })
    store().topicChanged({ ...old, parent_id: 'outro' })
    expect(store().missed).toEqual([])
    store().topicChanged(old)
    store().topicChanged(old)
    expect(store().missed).toEqual(['velho'])
    api.listPosts.mockResolvedValueOnce(page({ posts: [old, post()] }))
    await store().refresh()
    expect(store().missed).toEqual([])
    expect(store().list.posts.map((p) => p.id)).toEqual(['velho', 'p1'])
  })
})
