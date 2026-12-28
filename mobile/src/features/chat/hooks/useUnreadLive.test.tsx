import { act, renderHook } from '@testing-library/react-native'
import { realtime } from '../../../shared/api/realtime'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { searchMessages } from '../../search/api/search'
import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import type { ConversationSummary } from '../api/conversations'
import type { Message } from '../api/messages'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useSeenUntilStore } from '../store/seenUntilStore'
import { useUnreadStore } from '../store/unreadStore'
import { useUnreadLive } from './useUnreadLive'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'

let wsHandler: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {}))
}))
let mockOpen: () => void = () => {}
jest.mock('expo-secure-store')
jest.mock('../../../shared/api/realtime', () => ({
  realtime: { subscribe: jest.fn(), unsubscribe: jest.fn(), isConnected: () => false },
  onRealtimeReconnect: jest.fn(() => () => {}),
  onRealtimeOpen: jest.fn((l: () => void) => ((mockOpen = l), () => {}))
}))
jest.mock('../../search/api/search', () => ({ searchMessages: jest.fn() }))
jest.mock('../../notifications/hooks/useNotifySettingsLive', () => ({ notifySettingsReady: () => true }))

const conv = (id: string, unread = 0): ConversationSummary => ({
  id,
  type: 'dm',
  name: '',
  members: [],
  unread_count: unread,
  created_at: '2026-10-28T10:00:00Z',
  updated_at: '2026-10-28T10:00:00Z'
})
const message = (over: Partial<Message>): Message => ({
  id: 'm',
  author_id: 'outra',
  content: 'oi',
  created_at: '2026-10-28T11:00:00Z',
  ...over
})
const emit = (m: Message, extra: object = {}) => act(async () => wsHandler({ type: 'message:create', payload: { message: m, ...extra } }))

describe('useUnreadLive', () => {
  const load = jest.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState({ status: 'signedIn', user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
    useUnreadStore.setState(useUnreadStore.getInitialState(), true)
    useSeenUntilStore.setState({ byServer: {} })
    useActiveRoomStore.setState({ active: null })
    useServersStore.setState({ ...useServersStore.getInitialState(), servers: [{ id: 's1', name: 'A', owner_id: 'u' }] })
    useConversationsStore.setState({ ...useConversationsStore.getInitialState(), conversations: [conv('d1')], load })
  })

  it('carrega as conversas e assina a sala de cada servidor', async () => {
    await renderHook(() => useUnreadLive())
    expect(load).toHaveBeenCalled()
    expect(realtime.subscribe).toHaveBeenCalledWith('server:s1')
  })

  // Regressão: o app seguia recebendo (e contando) as mensagens de um servidor que a pessoa deixou.
  it('saiu de um servidor: sai da sala dele e esquece as não lidas; a sala dos outros continua', async () => {
    useServersStore.setState({ status: 'ready', servers: [{ id: 's1', name: 'A', owner_id: 'u' }, { id: 's2', name: 'B', owner_id: 'u' }] })
    await renderHook(() => useUnreadLive())
    await emit(message({ channel_id: 'c1' }), { server_id: 's1' })
    await act(async () => useServersStore.getState().removeServer('s1'))
    expect(jest.mocked(realtime.unsubscribe).mock.calls).toEqual([['server:s1']])
    expect(useUnreadStore.getState()).toMatchObject({ byChannel: {}, byServer: {} })
    expect(useSeenUntilStore.getState().byServer).toEqual({})
  })

  it('canal apagado com não lida: a bolinha do servidor apaga junto', async () => {
    const channel = { id: 'c1', server_id: 's1', name: 'geral', type: 'text' } as Channel
    useServersStore.setState({ channelsByServer: { s1: [channel] } })
    await renderHook(() => useUnreadLive())
    await emit(message({ channel_id: 'c1' }), { server_id: 's1' })
    await act(async () => useServersStore.setState({ channelsByServer: { s1: [] } }))
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
  })

  it('escrevi no canal pelo computador: a bolinha dele apaga', async () => {
    await renderHook(() => useUnreadLive())
    await emit(message({ channel_id: 'c1' }), { server_id: 's1' })
    await emit(message({ id: 'm2', channel_id: 'c1', author_id: 'eu' }), { server_id: 's1' })
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
  })

  // Regressão: em segundo plano a conexão fecha; ao voltar, os canais não mostravam o que chegou.
  it('a conexão abriu: conta o que chegou nos canais com o app fechado, menos os tópicos que eu não sigo', async () => {
    useSeenUntilStore.setState({ byServer: { s1: '2026-10-28T11:00:00Z' } })
    const missed = (id: string, over: object) => ({ ...message({ id, created_at: '2026-10-28T12:00:00Z' }), ...over })
    const results = [missed('m1', { channel_id: 'c1' }), missed('m2', { channel_id: 't1', topic_parent_id: 'c1' }), missed('m3', { channel_id: 't2', topic_parent_id: 'c1', content: 'oi @eu' })]
    jest.mocked(searchMessages).mockResolvedValue({ results, total: 3, total_capped: false, offset: 0, limit: 50 })
    await renderHook(() => useUnreadLive())
    await act(async () => mockOpen())
    expect(useUnreadStore.getState()).toMatchObject({ byChannel: { c1: 1, t2: 1 }, byServer: { s1: 2 }, mentionsByServer: { s1: 1 } })
  })

  it('DM nova de outra pessoa com o chat fechado: +1 não lida', async () => {
    await renderHook(() => useUnreadLive())
    await emit(message({ conversation_id: 'd1' }))
    expect(useConversationsStore.getState().conversations[0].unread_count).toBe(1)
  })

  it('DM com o chat aberto não conta; a minha também não', async () => {
    await renderHook(() => useUnreadLive())
    useActiveRoomStore.setState({ active: { kind: 'conversation', id: 'd1' } })
    await emit(message({ conversation_id: 'd1' }))
    useActiveRoomStore.setState({ active: null })
    await emit(message({ conversation_id: 'd1', author_id: 'eu' }))
    expect(useConversationsStore.getState().conversations[0].unread_count).toBe(0)
  })

  it('mensagem de canal fechado acende o servidor; a do canal aberto não', async () => {
    await renderHook(() => useUnreadLive())
    await emit(message({ channel_id: 'c1' }), { server_id: 's1' })
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
    useActiveRoomStore.setState({ active: { kind: 'channel', id: 'c1' } })
    await emit(message({ id: 'm2', channel_id: 'c1' }), { server_id: 's1' })
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
  })

  it('servidor silenciado: a mensagem do canal não acende a bolinha', async () => {
    useNotifySettingsStore.setState({ servers: { s1: { muted: true, muted_until: null, level: 'all', suppress_everyone: false } } })
    await renderHook(() => useUnreadLive())
    await emit(message({ channel_id: 'c1' }), { server_id: 's1' })
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
    useNotifySettingsStore.getState().reset()
  })

  it('deslogado: não carrega nem assina nada', async () => {
    useAuthStore.setState({ status: 'signedOut' })
    await renderHook(() => useUnreadLive())
    expect(load).not.toHaveBeenCalled()
    expect(realtime.subscribe).not.toHaveBeenCalled()
  })

  it('eventos que não são message:create ou sem mensagem são ignorados', async () => {
    await renderHook(() => useUnreadLive())
    await act(async () => wsHandler({ type: 'presence:update', payload: { user_id: 'x' } }))
    await act(async () => wsHandler({ type: 'message:create', payload: null }))
    expect(useConversationsStore.getState().conversations[0].unread_count).toBe(0)
    expect(useUnreadStore.getState().byServer).toEqual({})
  })

  it('mensagem de um tópico que eu sigo (topic:message) conta como não lida dele', async () => {
    await renderHook(() => useUnreadLive())
    await act(async () => wsHandler({ type: 'topic:message', payload: { channel_id: 't1', server_id: 's1', message: message({ channel_id: 't1' }) } }))
    expect(useUnreadStore.getState().byChannel.t1).toBe(1)
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
  })
})
