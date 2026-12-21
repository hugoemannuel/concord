import { beforeEach, describe, expect, it, vi } from 'vitest'

// ─── Mocks dos módulos que o store usa ──────────────────────────────────────

const ws = vi.hoisted(() => ({
  connected: true,
  config: null as null | { onOpen?: (reconnected: boolean) => void; onEvent: (e: unknown) => void }
}))
vi.mock('../../../shared/api/ws', () => ({
  WsClient: class {
    constructor(config: never) {
      ws.config = config
    }
    connect = vi.fn()
    disconnect = vi.fn()
    subscribe = vi.fn()
    unsubscribe = vi.fn()
    sendEvent = vi.fn()
    isConnected = (): boolean => ws.connected
  }
}))
const messagesApi = vi.hoisted(() => ({
  listChannelMessages: vi.fn(),
  listConversationMessages: vi.fn()
}))
vi.mock('../api/messages', () => ({
  MESSAGE_LIMIT: 50,
  listChannelMessages: messagesApi.listChannelMessages,
  listConversationMessages: messagesApi.listConversationMessages,
  sendChannelMessage: vi.fn(),
  deleteChannelMessage: vi.fn(),
  sendConversationMessage: vi.fn(),
  deleteConversationMessage: vi.fn(),
  createPoll: vi.fn(),
  votePoll: vi.fn(),
  endPoll: vi.fn()
}))
vi.mock('../api/conversations', () => ({ listConversations: vi.fn(async () => []) }))
vi.mock('../../friends/api/presence', () => ({ fetchPresence: vi.fn(async () => ({})) }))
vi.mock('../../servers/api/channels', () => ({ listChannels: vi.fn(async () => []) }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: {
    getState: () => ({
      currentServer: null,
      channels: [],
      fetchServers: vi.fn(async () => {}),
      fetchChannels: vi.fn()
    })
  }
}))
vi.mock('../../friends/store/friendStore', () => ({
  useFriendStore: { getState: () => ({ loadAll: vi.fn(async () => {}), blocked: [] }) }
}))
vi.mock('../../call/store/callStore', () => ({
  useCallStore: { getState: () => ({ handleWsReconnect: vi.fn(), handleWsEvent: vi.fn() }) }
}))
vi.mock('../../levels/store/levelStore', () => ({
  useLevelStore: {
    getState: () => ({ loadMe: vi.fn(async () => {}), handleWsEvent: vi.fn(), reset: vi.fn() })
  }
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 'tok', user: { id: 'eu', username: 'eu' } }) }
}))
vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
  useToastStore: { getState: () => ({ removeToast: vi.fn() }) }
}))
vi.mock('../../notifications/store/notificationPrefsStore', () => ({ notificationPrefs: () => ({}) }))
vi.mock('../../notifications/lib/notifications', () => ({
  mentionNotification: () => null,
  messageNotification: () => null,
  notificationSound: () => null,
  notifyDesktop: vi.fn(),
  deliverDesktop: vi.fn(),
  messageAlert: () => null
}))
vi.mock('../../call/lib/sounds', () => ({ playSound: vi.fn() }))
vi.mock('../../../app/router', () => ({ router: { navigate: vi.fn() } }))

import { useChatStore } from './chatStore'

const at = (minute: number): string => `2026-10-25T10:${String(minute).padStart(2, '0')}:00Z`
const msg = (id: string, minute: number, channel: string): Record<string, unknown> => ({
  id,
  author_id: 'ana',
  channel_id: channel,
  content: id,
  created_at: at(minute)
})
/** API: da mais nova para a mais antiga. */
const page = (...list: Record<string, unknown>[]): Record<string, unknown>[] => [...list].reverse()
const ids = (room: string): string[] =>
  (useChatStore.getState().messagesByRoom[room] ?? []).map((m) => m.id)

beforeEach(() => {
  useChatStore.getState().reset()
  vi.clearAllMocks()
})

describe('chatStore — reconexão (deploy)', () => {
  it('relê só as salas abertas; as duas estão na tela, então nada nelas vira não lido', async () => {
    messagesApi.listChannelMessages.mockImplementation(async (id: string) =>
      id === 'a' ? page(msg('a1', 1, 'a')) : page(msg('b1', 1, 'b'))
    )
    await useChatStore.getState().openRoom('channel:a')
    await useChatStore.getState().openRoom('channel:b') // a continua na tela (tópico ao lado do canal)

    // Canal c nunca aberto: só recebeu uma mensagem solta pelo WS.
    ws.config!.onEvent({
      type: 'message:create',
      payload: { message: msg('c9', 9, 'c'), server_id: 's1' }
    })
    expect(useChatStore.getState().unreadByRoom['channel:c']).toBe(1)

    // Na queda chegou a2 em a; c tem 50 mensagens antigas no servidor.
    messagesApi.listChannelMessages.mockReset()
    messagesApi.listChannelMessages.mockImplementation(async (id: string) => {
      if (id === 'a') return page(msg('a1', 1, 'a'), msg('a2', 2, 'a'))
      if (id === 'b') return page(msg('b1', 1, 'b'))
      return page(...Array.from({ length: 50 }, (_, i) => msg(`c${i}`, i % 60, 'c')))
    })

    await useChatStore.getState().resyncAfterReconnect()

    const fetched = messagesApi.listChannelMessages.mock.calls.map((c) => c[0])
    expect(fetched.sort()).toEqual(['a', 'b'])
    expect(useChatStore.getState().unreadByRoom['channel:c']).toBe(1)
    // Sala fechada não guarda lista (só o contador).
    expect(ids('channel:c')).toEqual([])
    expect(ids('channel:a')).toEqual(['a1', 'a2'])
    expect(useChatStore.getState().unreadByRoom['channel:a']).toBe(0)
    expect(useChatStore.getState().unreadByRoom['channel:b']).toBe(0)
  })

  it('sala cuja primeira carga falhou é carregada na reconexão, sem não lidas', async () => {
    messagesApi.listChannelMessages.mockRejectedValueOnce(new Error('servidor reiniciando'))
    await useChatStore.getState().openRoom('channel:a')
    await useChatStore.getState().openRoom('channel:b') // a deixa de ser a ativa
    expect(ids('channel:a')).toEqual([])

    messagesApi.listChannelMessages.mockReset()
    messagesApi.listChannelMessages.mockImplementation(async (id: string) =>
      id === 'a' ? page(msg('a1', 1, 'a'), msg('a2', 2, 'a')) : page()
    )
    await useChatStore.getState().resyncAfterReconnect()

    expect(ids('channel:a')).toEqual(['a1', 'a2'])
    // A página é o histórico da sala, não mensagem nova.
    expect(useChatStore.getState().unreadByRoom['channel:a']).toBe(0)

    // Da próxima vez ela já conta como carregada: a mensagem perdida entra na lista.
    messagesApi.listChannelMessages.mockImplementation(async (id: string) =>
      id === 'a' ? page(msg('a1', 1, 'a'), msg('a2', 2, 'a'), msg('a3', 3, 'a')) : page()
    )
    await useChatStore.getState().resyncAfterReconnect()
    expect(ids('channel:a')).toEqual(['a1', 'a2', 'a3'])
    expect(useChatStore.getState().unreadByRoom['channel:a']).toBe(0)
  })

  it('junta pela ordem do chat: (created_at, id), uma por id, com o que chegou pelo WS', async () => {
    const same = '2026-10-25T10:05:00.123456Z'
    messagesApi.listChannelMessages.mockResolvedValue(page(msg('m1', 1, 'a')))
    await useChatStore.getState().openRoom('channel:a')

    // Durante a busca chega pelo WS uma mensagem que também vem na página.
    messagesApi.listChannelMessages.mockReset()
    messagesApi.listChannelMessages.mockImplementation(async () => {
      ws.config!.onEvent({
        type: 'message:create',
        payload: { message: { ...msg('m3', 0, 'a'), created_at: same }, server_id: 's1' }
      })
      return page(
        msg('m1', 1, 'a'),
        { ...msg('m2', 0, 'a'), created_at: same },
        {
          ...msg('m3', 0, 'a'),
          created_at: same
        }
      )
    })
    await useChatStore.getState().resyncAfterReconnect()

    expect(ids('channel:a')).toEqual(['m1', 'm2', 'm3'])
  })

  it('sala fechada durante a busca não volta a ter lista', async () => {
    messagesApi.listChannelMessages.mockResolvedValue(page(msg('a1', 1, 'a')))
    await useChatStore.getState().openRoom('channel:a')
    messagesApi.listChannelMessages.mockReset()
    messagesApi.listChannelMessages.mockImplementation(async () => {
      useChatStore.getState().closeRoom('channel:a')
      return page(msg('a1', 1, 'a'), msg('a2', 2, 'a'))
    })

    await useChatStore.getState().resyncAfterReconnect()

    expect(useChatStore.getState().messagesByRoom['channel:a']).toBeUndefined()
  })

  it('sala fechada não é mais relida', async () => {
    messagesApi.listChannelMessages.mockResolvedValue(page(msg('a1', 1, 'a')))
    await useChatStore.getState().openRoom('channel:a')
    useChatStore.getState().closeRoom('channel:a')
    messagesApi.listChannelMessages.mockClear()

    await useChatStore.getState().resyncAfterReconnect()

    expect(messagesApi.listChannelMessages).not.toHaveBeenCalled()
  })
})

describe('chatStore — conversationsLoaded (skeleton só na primeira carga)', () => {
  it('começa falso e vira verdadeiro com a primeira lista, mesmo vazia', async () => {
    expect(useChatStore.getState().conversationsLoaded).toBe(false)
    await useChatStore.getState().fetchConversations()
    expect(useChatStore.getState().conversationsLoaded).toBe(true)
  })

  it('reler as conversas não volta ao skeleton', async () => {
    await useChatStore.getState().fetchConversations()
    const seen: boolean[] = []
    const stop = useChatStore.subscribe((s) => seen.push(s.conversationsLoaded))
    await useChatStore.getState().fetchConversations()
    stop()
    expect(seen.every(Boolean)).toBe(true)
  })

  it('erro ao buscar também encerra o skeleton', async () => {
    const { listConversations } = await import('../api/conversations')
    vi.mocked(listConversations).mockRejectedValueOnce(new Error('rede fora'))
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    await useChatStore.getState().fetchConversations()
    expect(useChatStore.getState().conversationsLoaded).toBe(true)
  })

  it('reset (sair da conta) volta à primeira carga', async () => {
    await useChatStore.getState().fetchConversations()
    useChatStore.getState().reset()
    expect(useChatStore.getState().conversationsLoaded).toBe(false)
  })
})

describe('chatStore — sala em carregamento', () => {
  it('carregando só até a lista chegar; fechar a sala apaga a lista (volta ao skeleton)', async () => {
    let resolve: (v: Record<string, unknown>[]) => void = () => {}
    messagesApi.listChannelMessages.mockReturnValue(
      new Promise<Record<string, unknown>[]>((r) => (resolve = r))
    )
    const opening = useChatStore.getState().openRoom('channel:z')
    expect(useChatStore.getState().loadingByRoom['channel:z']).toBe(true)
    expect(useChatStore.getState().messagesByRoom['channel:z']).toBeUndefined()
    resolve(page(msg('z1', 1, 'z')))
    await opening
    expect(useChatStore.getState().loadingByRoom['channel:z']).toBe(false)
    expect(ids('channel:z')).toEqual(['z1'])
  })
})

describe('envio com o WS caído', () => {
  it.each(['mensagem', 'enquete'])(
    '%s que termina depois de a sala fechar não a deixa como vista: a próxima conta',
    async (kind) => {
      messagesApi.listConversationMessages.mockResolvedValue(page())
      ws.connected = false
      const store = useChatStore.getState()
      await store.openRoom('conversation:d1')
      const sending =
        kind === 'mensagem'
          ? store.sendToRoom('conversation:d1', 'oi')
          : store.createPollInRoom('conversation:d1', {} as never)
      store.closeRoom('conversation:d1')
      await sending
      ws.connected = true
      ws.config!.onEvent({
        type: 'message:create',
        payload: { message: { ...msg('m1', 1, 'x'), channel_id: null, conversation_id: 'd1' } }
      })
      expect(useChatStore.getState().unreadByRoom['conversation:d1']).toBe(1)
    }
  )
})
