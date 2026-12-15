import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Message } from '../api/messages'

const ws = vi.hoisted(() => ({
  config: null as null | { onEvent: (e: unknown) => void }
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
    isConnected = (): boolean => true
  }
}))

const api = vi.hoisted(() => ({
  listChannelMessages: vi.fn(),
  listConversationMessages: vi.fn(),
  sendChannelMessage: vi.fn()
}))

vi.mock('../api/messages', () => ({
  MESSAGE_LIMIT: 50,
  listChannelMessages: api.listChannelMessages,
  listConversationMessages: api.listConversationMessages,
  fetchRoomMessages: (room: string, query?: unknown) =>
    room.startsWith('channel:')
      ? api.listChannelMessages(room.slice('channel:'.length), query)
      : api.listConversationMessages(room.slice('conversation:'.length), query),
  sendChannelMessage: api.sendChannelMessage,
  deleteChannelMessage: vi.fn(),
  sendConversationMessage: vi.fn(),
  deleteConversationMessage: vi.fn(),
  editMessage: vi.fn(),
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
import { useChatWindowStore } from './chatWindowStore'
import { jumpToRoomMessage, loadNewerInRoom, returnRoomToPresent } from './chatRoomNavigation'

const ROOM = 'channel:geral'
const msg = (n: number, author = 'ana'): Message =>
  ({
    id: `m${n}`,
    author_id: author,
    channel_id: 'geral',
    content: `msg ${n}`,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString()
  }) as Message

const descRange = (from: number, to: number): Message[] =>
  Array.from({ length: to - from + 1 }, (_, i) => msg(to - i))

const ids = (): string[] => (useChatStore.getState().messagesByRoom[ROOM] ?? []).map((m) => m.id)

beforeEach(() => {
  useChatStore.getState().reset()
  useChatWindowStore.getState().reset()
  vi.clearAllMocks()
})

describe('chatRoomNavigation — salto otimizado e volta ao presente', () => {
  it('mensagem já carregada: não faz requisição', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(1, 50))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockClear()

    const res = await jumpToRoomMessage(ROOM, 'm25')
    expect(res).toEqual({ found: true, replaced: false })
    expect(api.listChannelMessages).not.toHaveBeenCalled()
  })

  it('mensagem muito antiga: faz apenas 1 request com around, substitui janela e ativa modo histórico', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(4951, 5000))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockClear()

    // 25 antes (1..25) + alvo (26) + 24 depois (27..50)
    api.listChannelMessages.mockResolvedValueOnce(descRange(1, 50))
    const res = await jumpToRoomMessage(ROOM, 'm26')

    expect(res).toEqual({ found: true, replaced: true })
    expect(api.listChannelMessages).toHaveBeenCalledTimes(1)
    expect(api.listChannelMessages).toHaveBeenCalledWith('geral', { around: 'm26' })
    expect(ids()[0]).toBe('m1')
    expect(ids().at(-1)).toBe('m50')
    expect(useChatWindowStore.getState().isDetached(ROOM)).toBe(true)
    expect(useChatStore.getState().hasMoreByRoom[ROOM]).toBe(true)
  })

  it('mensagem apagada/inexistente: devolve found = false sem destruir a lista atual', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(51, 100))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockResolvedValueOnce([])

    const res = await jumpToRoomMessage(ROOM, 'sumiu')
    expect(res).toEqual({ found: false, replaced: false })
    expect(ids()[0]).toBe('m51')
    expect(ids().at(-1)).toBe('m100')
    expect(useChatWindowStore.getState().isDetached(ROOM)).toBe(false)
  })

  it('enquanto no modo histórico: WS não mistura mensagem nova na janela antiga e conta no selo', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(4951, 5000))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockResolvedValueOnce(descRange(1, 50))
    await jumpToRoomMessage(ROOM, 'm26')

    ws.config!.onEvent({
      type: 'message:create',
      payload: { message: msg(5001, 'bia'), server_id: 's1' }
    })

    expect(ids().at(-1)).toBe('m50')
    expect(useChatWindowStore.getState().missedByRoom[ROOM]).toBe(1)
  })

  it('loadNewerInRoom avança com after e sai do modo histórico quando alcança o presente', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(101, 150))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockResolvedValueOnce(descRange(1, 50))
    await jumpToRoomMessage(ROOM, 'm26')

    api.listChannelMessages.mockResolvedValueOnce(descRange(51, 100))
    await loadNewerInRoom(ROOM)
    expect(api.listChannelMessages).toHaveBeenLastCalledWith('geral', { after: 'm50' })
    expect(useChatWindowStore.getState().isDetached(ROOM)).toBe(true)
    expect(ids().at(-1)).toBe('m100')

    // Página incompleta: chegou no fim
    api.listChannelMessages.mockResolvedValueOnce(descRange(101, 120))
    await loadNewerInRoom(ROOM)
    expect(useChatWindowStore.getState().isDetached(ROOM)).toBe(false)
    expect(ids().at(-1)).toBe('m120')
  })

  it('returnRoomToPresent recarrega as mensagens mais recentes e descarta loadOlder atrasado', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(4951, 5000))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockResolvedValueOnce(descRange(101, 150))
    await jumpToRoomMessage(ROOM, 'm126')

    // Dispara um loadOlder que vai demorar a responder.
    let resolveOlder: (list: Message[]) => void = () => {}
    api.listChannelMessages.mockReturnValueOnce(
      new Promise<Message[]>((r) => {
        resolveOlder = r
      })
    )
    const olderPromise = useChatStore.getState().loadOlder(ROOM)

    // Enquanto loadOlder está em voo, a pessoa clica em "Voltar à última mensagem".
    api.listChannelMessages.mockResolvedValueOnce(descRange(4952, 5001))
    const reloaded = await returnRoomToPresent(ROOM)
    expect(reloaded).toBe(true)
    expect(useChatWindowStore.getState().isDetached(ROOM)).toBe(false)
    expect(ids()[0]).toBe('m4952')
    expect(ids().at(-1)).toBe('m5001')

    // A resposta atrasada do loadOlder chega depois e precisa ser ignorada!
    resolveOlder(descRange(51, 100))
    await olderPromise
    expect(ids()[0]).toBe('m4952')
    expect(ids().at(-1)).toBe('m5001')
  })

  it('returnRoomToPresent em sala já conectada não faz request mas invalida loadOlder em voo', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(51, 100))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockClear()

    let resolveOlder: (list: Message[]) => void = () => {}
    api.listChannelMessages.mockReturnValueOnce(
      new Promise<Message[]>((r) => {
        resolveOlder = r
      })
    )
    const olderPromise = useChatStore.getState().loadOlder(ROOM)

    const reloaded = await returnRoomToPresent(ROOM)
    expect(reloaded).toBe(false)
    expect(api.listChannelMessages).toHaveBeenCalledTimes(1) // só o loadOlder que já estava em voo

    resolveOlder(descRange(1, 50))
    await olderPromise
    // Página antiga atrasada não entrou em cima durante a volta ao fim
    expect(ids()[0]).toBe('m51')
  })

  it('resyncAfterReconnect não corrompe janela histórica', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(4951, 5000))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockResolvedValueOnce(descRange(1, 50))
    await jumpToRoomMessage(ROOM, 'm26')
    api.listChannelMessages.mockClear()

    await useChatStore.getState().resyncAfterReconnect()
    expect(api.listChannelMessages).not.toHaveBeenCalled()
    expect(ids()[0]).toBe('m1')
    expect(ids().at(-1)).toBe('m50')
  })

  it('enviar mensagem estando no passado volta para o presente', async () => {
    api.listChannelMessages.mockResolvedValueOnce(descRange(4951, 5000))
    await useChatStore.getState().openRoom(ROOM)
    api.listChannelMessages.mockResolvedValueOnce(descRange(1, 50))
    await jumpToRoomMessage(ROOM, 'm26')

    const sent = msg(5001, 'eu')
    api.sendChannelMessage.mockResolvedValueOnce(sent)
    api.listChannelMessages.mockResolvedValueOnce([sent, ...descRange(4952, 5000)])

    await useChatStore.getState().sendToRoom(ROOM, 'oi de volta')
    expect(useChatWindowStore.getState().isDetached(ROOM)).toBe(false)
    expect(ids().at(-1)).toBe('m5001')
  })
})
