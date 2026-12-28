import { beforeEach, describe, expect, it, vi } from 'vitest'

// server:update traz o servidor inteiro: aplica como patch, sem recarregar o
// servidor aberto (o recarregar trocava a tela pelo "Carregando servidor...").

vi.mock('../api/messages', () => ({
  MESSAGE_LIMIT: 50,
  listChannelMessages: vi.fn(async () => []),
  listConversationMessages: vi.fn(async () => []),
  sendChannelMessage: vi.fn(),
  sendConversationMessage: vi.fn(),
  deleteChannelMessage: vi.fn(),
  deleteConversationMessage: vi.fn(),
  createPoll: vi.fn(),
  votePoll: vi.fn(),
  endPoll: vi.fn()
}))
vi.mock('../../../shared/api/ws', () => ({
  WsClient: class {
    connect = vi.fn()
    disconnect = vi.fn()
    subscribe = vi.fn()
    unsubscribe = vi.fn()
    sendEvent = vi.fn()
    isConnected = (): boolean => true
  }
}))
vi.mock('../api/conversations', () => ({ listConversations: vi.fn(async () => []) }))
vi.mock('../../friends/api/presence', () => ({ fetchPresence: vi.fn(async () => ({})) }))
vi.mock('../../servers/api/channels', () => ({ listChannels: vi.fn(async () => []) }))
vi.mock('../../../app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('../../call/lib/sounds', () => ({ playSound: vi.fn() }))
vi.mock('../../notifications/lib/notifications', () => ({
  messageNotification: () => null,
  mentionNotification: () => null,
  notificationSound: () => null,
  notifyDesktop: vi.fn(),
  deliverDesktop: vi.fn(),
  messageAlert: () => null
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: {
    getState: () => ({ accessToken: 'tok', user: { id: 'me', username: 'me', status: 'online' } })
  }
}))
const servers = vi.hoisted(() => ({
  updateLocalServer: vi.fn(),
  selectServer: vi.fn(async () => {}),
  refreshServer: vi.fn(async () => {}),
  servers: [] as { id: string; suspended_at?: string | null }[],
  currentServer: { id: 's1' } as { id: string; suspended_at?: string | null } | null
}))
vi.mock('../../servers/store/serverStore', () => ({ useServerStore: { getState: () => servers } }))
// O chatStore consulta quem está bloqueado e se a janela tem foco.
vi.mock('../../friends/store/friendStore', () => ({ useFriendStore: { getState: () => ({ blocked: [] }) } }))
vi.stubGlobal('document', { hasFocus: () => false })
const callState = vi.hoisted(() => ({
  status: 'idle' as string,
  type: null as string | null,
  serverId: null as string | null,
  channelId: null as string | null,
  endCall: vi.fn()
}))
vi.mock('../../call/store/callStore', () => ({ useCallStore: { getState: () => callState } }))
vi.mock('../../levels/store/levelStore', () => ({ useLevelStore: { getState: () => ({}) } }))
vi.mock('../../call/store/soundboardStore', () => ({ useSoundboardStore: { getState: () => ({}) } }))
vi.mock('../../profile/store/profileStore', () => ({ useProfileStore: { getState: () => ({}) } }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: {} }))
vi.mock('../../notifications/store/notificationPrefsStore', () => ({ notificationPrefs: () => ({}) }))

const { useChatStore } = await import('./chatStore')

const send = (payload: Record<string, unknown>): void =>
  useChatStore.getState().handleWsEvent({ type: 'server:update', payload } as never)

beforeEach(() => {
  servers.updateLocalServer.mockClear()
  servers.selectServer.mockClear()
  servers.refreshServer.mockClear()
  servers.servers = []
  servers.currentServer = { id: 's1', suspended_at: null }
  callState.status = 'idle'
  callState.type = null
  callState.serverId = null
  callState.channelId = null
  callState.endCall.mockClear()
  useChatStore.setState({
    channelsByServer: {},
    messagesByRoom: {},
    unreadByRoom: {},
    unreadByServer: {},
    activeRoom: null
  })
})

describe('server:update', () => {
  it('com o servidor no evento: só aplica por cima, sem recarregar', () => {
    const server = { id: 's1', name: 'Novo nome', owner_id: 'ana' }
    send({ server_id: 's1', server })
    expect(servers.updateLocalServer).toHaveBeenCalledWith(server)
    expect(servers.selectServer).not.toHaveBeenCalled()
    expect(servers.refreshServer).not.toHaveBeenCalled()
    expect(callState.endCall).not.toHaveBeenCalled()
  })

  it('ativo para suspenso: limpa canais, fecha sala ativa e sai de chamada daquele servidor', () => {
    useChatStore.setState({
      channelsByServer: { s1: ['c1', 'c2'] },
      messagesByRoom: { 'channel:c1': [] },
      unreadByRoom: { 'channel:c1': 3 },
      unreadByServer: { s1: 3 },
      activeRoom: 'channel:c1'
    })
    callState.status = 'active'
    callState.type = 'channel'
    callState.serverId = 's1'
    callState.channelId = 'c2'

    send({
      server_id: 's1',
      server: { id: 's1', name: 'Clube', owner_id: 'ana', suspended_at: '2026-12-28T15:00:00Z' }
    })

    expect(servers.updateLocalServer).toHaveBeenCalled()
    expect(useChatStore.getState().channelsByServer.s1).toBeUndefined()
    expect(useChatStore.getState().unreadByServer.s1).toBeUndefined()
    expect(useChatStore.getState().activeRoom).toBeNull()
    expect(callState.endCall).toHaveBeenCalledTimes(1)
  })

  it('ativo para suspenso em outro servidor não derruba chamada de outro servidor nem de DM', () => {
    callState.status = 'active'
    callState.type = 'channel'
    callState.serverId = 's2'
    callState.channelId = 'c9'
    servers.servers = [{ id: 's1', suspended_at: null }]
    servers.currentServer = { id: 's2', suspended_at: null }

    send({
      server_id: 's1',
      server: { id: 's1', name: 'Clube', owner_id: 'ana', suspended_at: '2026-12-28T15:00:00Z' }
    })

    expect(callState.endCall).not.toHaveBeenCalled()
  })

  it('suspenso para ativo no servidor aberto: recarrega servidor e canais', () => {
    servers.currentServer = { id: 's1', suspended_at: '2026-12-28T15:00:00Z' }
    const fetchChannelsForServers = vi.fn(async () => {})
    useChatStore.setState({ fetchChannelsForServers })

    send({
      server_id: 's1',
      server: {
        id: 's1',
        name: 'Clube',
        owner_id: 'ana',
        suspended_at: null,
        suspended_reason: ''
      }
    })

    expect(servers.refreshServer).toHaveBeenCalledWith('s1')
    expect(fetchChannelsForServers).toHaveBeenCalledWith(['s1'])
  })

  it('sem o servidor no evento: relê o aberto por baixo', () => {
    send({ server_id: 's1' })
    expect(servers.selectServer).toHaveBeenCalledWith('s1')
  })

  it('sem o servidor no evento e outro aberto: não faz nada', () => {
    servers.currentServer = { id: 's2' }
    send({ server_id: 's1' })
    expect(servers.selectServer).not.toHaveBeenCalled()
    expect(servers.updateLocalServer).not.toHaveBeenCalled()
  })
})
