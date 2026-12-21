import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { listPosts, type ForumSort } from '../api/forum'
import { postFixture as post } from '../lib/postFixture'
import { useForumPosts } from './useForumPosts'

let wsHandler: (event: WsEvent) => void = () => {}
let mockReconnect: () => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {})) }))
jest.mock('../../../shared/api/realtime', () => ({
  realtime: { subscribe: jest.fn(), unsubscribe: jest.fn() },
  onRealtimeReconnect: jest.fn((l: () => void) => ((mockReconnect = l), () => {}))
}))
jest.mock('../api/forum', () => ({ listPosts: jest.fn() }))

const list = jest.mocked(listPosts)
interface Props {
  sort: ForumSort | null
  tag?: string
  q: string
}
const setup = (initialProps: Props) => renderHook((p: Props) => useForumPosts('f1', p.sort, p.tag, p.q), { initialProps })

beforeEach(() => {
  jest.resetAllMocks()
  jest.requireMock('../../../shared/api/ws').onWsEvent.mockImplementation((l: (e: WsEvent) => void) => ((wsHandler = l), () => {}))
  jest.requireMock('../../../shared/api/realtime').onRealtimeReconnect.mockImplementation((l: () => void) => ((mockReconnect = l), () => {}))
})

describe('useForumPosts', () => {
  it('espera a ordem padrão; depois busca, pagina e segue os eventos', async () => {
    list.mockResolvedValueOnce({ pinned: [post({ id: 'fixo', pinned: true })], posts: [post({ id: 'a' })], next_cursor: 'c2' })
    const { result, rerender } = await setup({ sort: null, q: '' })
    expect(list).not.toHaveBeenCalled()
    await rerender({ sort: 'activity', q: '' })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.pinned.map((p) => p.id)).toEqual(['fixo'])
    list.mockResolvedValueOnce({ posts: [post({ id: 'b' })] })
    await act(async () => result.current.loadMore())
    expect(list).toHaveBeenLastCalledWith('f1', { sort: 'activity', tag: undefined, q: '' }, 'c2')
    expect(result.current.posts.map((p) => p.id)).toEqual(['a', 'b'])
    await act(async () => result.current.loadMore())
    expect(list).toHaveBeenCalledTimes(2)
    await act(async () => wsHandler({ type: 'topic:delete', payload: { parent_id: 'f1', topic_id: 'a' } }))
    expect(result.current.posts.map((p) => p.id)).toEqual(['b'])
  })

  it('trocar o filtro descarta a resposta do pedido antigo', async () => {
    let answerOld: (page: { posts: ReturnType<typeof post>[] }) => void = () => {}
    list.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)))
    list.mockResolvedValueOnce({ posts: [post({ id: 'novo' })] })
    const { result, rerender } = await setup({ sort: 'activity', q: '' })
    await rerender({ sort: 'activity', tag: 'g1', q: '' })
    await act(async () => answerOld({ posts: [post({ id: 'velho' })] }))
    expect(result.current.posts.map((p) => p.id)).toEqual(['novo'])
  })

  it('falhou: tenta de novo; voltou a conexão: recarrega sem piscar', async () => {
    list.mockRejectedValueOnce(new Error('rede'))
    const { result } = await setup({ sort: 'created', q: '' })
    await waitFor(() => expect(result.current.status).toBe('error'))
    list.mockResolvedValue({ posts: [post({ id: 'a' })] })
    await act(async () => result.current.retry())
    expect(result.current.status).toBe('ready')
    list.mockRejectedValueOnce(new Error('rede'))
    await act(async () => mockReconnect())
    expect(result.current.status).toBe('ready')
    expect(result.current.posts).toHaveLength(1)
  })

  it('a conexão volta com a primeira carga no ar e a recarga falha: mostra o erro, não fica carregando', async () => {
    list.mockReturnValueOnce(new Promise(() => {}))
    list.mockRejectedValueOnce(new Error('rede'))
    const { result } = await setup({ sort: 'activity', q: '' })
    expect(result.current.status).toBe('loading')
    await act(async () => mockReconnect())
    expect(result.current.status).toBe('error')
  })

  it('resposta num post de outra página: avisa, e reler o traz', async () => {
    list.mockResolvedValueOnce({ posts: [post({ id: 'a' })], next_cursor: 'c2' })
    const { result } = await setup({ sort: 'activity', q: '' })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.missed).toBe(false)
    const far = post({ id: 'z', message_count: 5, last_activity_at: '2026-12-22T12:00:00Z' })
    await act(async () => wsHandler({ type: 'topic:activity', payload: { parent_id: 'f1', topic: far } }))
    expect(result.current.missed).toBe(true)
    list.mockResolvedValueOnce({ posts: [far, post({ id: 'a' })] })
    await act(async () => result.current.refresh())
    expect(result.current.missed).toBe(false)
    expect(result.current.posts.map((p) => p.id)).toEqual(['z', 'a'])
  })
})
