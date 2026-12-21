import { useUnreadStore } from '../../chat/store/unreadStore'
import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { listServerTopics } from '../api/topics'
import { topicFixture as topic } from '../lib/topicFixture'
import { useTopicsStore } from '../store/topicsStore'
import { useTopicsLive } from './useTopicsLive'

let wsHandler: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {})) }))
jest.mock('../api/topics', () => ({ listServerTopics: jest.fn().mockResolvedValue([]), getTopic: jest.fn() }))

const setChannels = (channelsByServer: object) => act(async () => useServersStore.setState({ channelsByServer } as never))

beforeEach(() => {
  jest.clearAllMocks()
  useTopicsStore.getState().reset()
  useAuthStore.setState({ status: 'signedIn' })
  useServersStore.setState({ channelsByServer: {} })
})

describe('useTopicsLive', () => {
  it('carrega os tópicos quando os canais do servidor carregam, e só dele quando recarregam', async () => {
    useServersStore.setState({ channelsByServer: { s1: [] } })
    await renderHook(() => useTopicsLive())
    expect(listServerTopics).toHaveBeenCalledWith('s1')
    const s1 = useServersStore.getState().channelsByServer.s1
    await setChannels({ s1, s2: [] })
    expect(jest.mocked(listServerTopics).mock.calls).toEqual([['s1'], ['s2']])
  })

  it('segue os eventos', async () => {
    await renderHook(() => useTopicsLive())
    await act(async () => wsHandler({ type: 'topic:update', payload: { topic: topic() } }))
    expect(useTopicsStore.getState().byId.t1).toBeDefined()
  })

  it('deslogado não faz nada', async () => {
    useAuthStore.setState({ status: 'signedOut' })
    useServersStore.setState({ channelsByServer: { s1: [] } })
    await renderHook(() => useTopicsLive())
    expect(listServerTopics).not.toHaveBeenCalled()
  })

  it('post novo num fórum fechado acende o fórum', async () => {
    await renderHook(() => useTopicsLive())
    await act(async () => wsHandler({ type: 'forum:post', payload: { server_id: 's1', channel_id: 'f1', post: topic({ id: 'p1', owner_id: 'outra' }) } }))
    expect(useUnreadStore.getState().byChannel.f1).toBe(1)
    useUnreadStore.getState().reset()
  })
})
