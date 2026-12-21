import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Message } from '../../chat/api/messages'
import type { ChatState } from '../../chat/store/chatStore'
import type { ChatWsContext } from '../../chat/store/wsEvents/context'
import { topicFixture as topic } from '../lib/topicFixture'

const env = vi.hoisted(() => ({
  path: '/servers/s1/channels/c1',
  navigate: vi.fn(),
  toast: { info: vi.fn() },
  deliver: vi.fn()
}))
vi.mock('../../../app/router', () => ({
  router: {
    navigate: env.navigate,
    get state() {
      return { location: { pathname: env.path } }
    }
  }
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: env.toast }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'eu', username: 'eu', status: 'online' } }) }
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: { getState: () => ({ channels: [], nicknames: {} }) }
}))
vi.mock('../../servers/store/myRolesStore', () => ({ myRoleIdsIn: () => [] }))
vi.mock('../../friends/store/friendStore', () => ({ useFriendStore: { getState: () => ({ blocked: [] }) } }))
vi.mock('../../call/lib/sounds', () => ({ playSound: vi.fn() }))
vi.mock('../../notifications/lib/notifications', async (original) => ({
  ...(await original<typeof import('../../notifications/lib/notifications')>()),
  deliverDesktop: env.deliver
}))
vi.stubGlobal('document', { hasFocus: () => true, visibilityState: 'visible' })

const { TOPIC_HANDLERS } = await import('./topicWsEvents')
const { useTopicStore } = await import('./topicStore')
const { useNotifySettingsStore } = await import('../../notifications/store/notifySettingsStore')

let state: ChatState
const open = new Set<string>()
const ctx = {
  set: (next) => {
    state = { ...state, ...next(state) }
  },
  get: () => state,
  isRoomOpen: (room) => open.has(room),
  dropRoom: vi.fn((room: string) => void open.delete(room)),
  settleEcho: vi.fn(),
  claimNotification: () => true,
  markReadSoon: vi.fn()
} as ChatWsContext

const send = (type: string, payload: Record<string, unknown>): void =>
  TOPIC_HANDLERS[type](payload, ctx, { type, payload })
const msg = (extra: Partial<Message> = {}): Message =>
  ({ id: 'm9', author_id: 'ana', channel_id: 't1', content: 'oi', created_at: 't', ...extra }) as Message
const known = (id = 't1'): ReturnType<typeof topic> | undefined => useTopicStore.getState().byId[id]

beforeEach(() => {
  vi.clearAllMocks()
  open.clear()
  env.path = '/servers/s1/channels/c1'
  useTopicStore.getState().reset()
  useNotifySettingsStore.setState({ servers: {}, channels: {} })
  state = {
    messagesByRoom: { 'channel:c1': [msg({ id: 'm1', channel_id: 'c1' })] },
    unreadByRoom: {},
    unreadByServer: {},
    mentionsByRoom: {},
    mentionsByServer: {},
    conversations: [],
    activeRoom: 'channel:c1'
  } as unknown as ChatState
})

describe('topic:create, topic:update e topic:activity', () => {
  it.each(['topic:create', 'topic:update', 'topic:activity'])(
    '%s guarda o tópico e atualiza o cartão na mensagem de origem',
    (type) => {
      send(type, { server_id: 's1', parent_id: 'c1', topic: topic({ source_message_id: 'm1' }) })
      expect(known()?.name).toBe('Churrasco')
      expect(state.messagesByRoom['channel:c1'][0].topic?.id).toBe('t1')
    }
  )

  it('criado por mim em outra janela: já participo', () => {
    send('topic:create', { topic: topic({ owner_id: 'eu' }) })
    expect(known()?.joined).toBe(true)
    send('topic:create', { topic: topic({ id: 't2' }) })
    expect(known('t2')?.joined).toBeUndefined()
  })

  it('evento sem tópico é ignorado', () => {
    send('topic:update', {})
    expect(useTopicStore.getState().byId).toEqual({})
  })
})

describe('topic:joined e topic:left', () => {
  it('mudam só a minha participação', () => {
    send('topic:joined', { topic: topic({ joined: true }) })
    expect(known()?.joined).toBe(true)
    send('topic:left', { topic: topic({ joined: false }) })
    expect(known()?.joined).toBe(false)
  })
})

describe('topic:message', () => {
  const arrive = (extra: Partial<Message> = {}): void =>
    send('topic:message', { channel_id: 't1', server_id: 's1', message: msg(extra), topic: topic() })

  it('conta não lida no tópico e no servidor e avisa, mesmo sem menção', () => {
    arrive()
    expect(state.unreadByRoom).toEqual({ 'channel:t1': 1 })
    expect(state.unreadByServer).toEqual({ s1: 1 })
    expect(state.messagesByRoom['channel:t1']).toBeUndefined()
    expect(env.deliver).toHaveBeenCalledWith(
      expect.objectContaining({ route: '/servers/s1/channels/c1/topicos/t1' })
    )
  })

  it('canal pai em "só menções": não conta nem avisa', () => {
    useNotifySettingsStore.setState({
      channels: { c1: { muted: false, muted_until: null, level: 'mentions', suppress_everyone: false } }
    })
    arrive()
    expect(state.unreadByRoom).toEqual({})
    expect(env.deliver).not.toHaveBeenCalled()
  })

  it('mensagem minha, de outro aparelho: nem conta nem avisa', () => {
    arrive({ author_id: 'eu' })
    expect(state.unreadByRoom).toEqual({})
    expect(env.deliver).not.toHaveBeenCalled()
  })

  it('tópico aberto ao lado: entra na lista e não conta', () => {
    open.add('channel:t1')
    state = { ...state, messagesByRoom: { ...state.messagesByRoom, 'channel:t1': [] } }
    arrive()
    expect(state.messagesByRoom['channel:t1'].map((m) => m.id)).toEqual(['m9'])
    expect(state.unreadByRoom).toEqual({})
  })
})

describe('topic:delete', () => {
  const drop = (): void => send('topic:delete', { server_id: 's1', parent_id: 'c1', topic_id: 't1' })

  it('some o tópico, a sala, as não lidas e o cartão', () => {
    send('topic:create', { topic: topic({ source_message_id: 'm1' }) })
    state = { ...state, unreadByRoom: { 'channel:t1': 2 }, unreadByServer: { s1: 2 } }
    drop()
    expect(known()).toBeUndefined()
    expect(state.unreadByRoom).toEqual({})
    expect(state.unreadByServer).toEqual({ s1: 0 })
    expect(state.messagesByRoom['channel:c1'][0].topic).toBeNull()
    expect(ctx.dropRoom).toHaveBeenCalledWith('channel:t1')
    expect(env.navigate).not.toHaveBeenCalled()
  })

  it('com ele aberto: avisa e volta ao canal', () => {
    env.path = '/servers/s1/channels/c1/topicos/t1'
    drop()
    expect(env.navigate).toHaveBeenCalledWith('/servers/s1/channels/c1', { replace: true })
    expect(env.toast.info).toHaveBeenCalledWith('Este tópico foi apagado.')
  })
})
