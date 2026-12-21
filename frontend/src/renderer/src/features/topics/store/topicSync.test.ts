import { beforeEach, describe, expect, it, vi } from 'vitest'
import { topicFixture as topic } from '../lib/topicFixture'

const env = vi.hoisted(() => ({ state: {} as Record<string, unknown>, open: new Set<string>() }))
vi.mock('../../chat/store/chatStore', () => ({
  isChatRoomOpen: (room: string) => env.open.has(room),
  useChatStore: {
    getState: () => env.state,
    setState: (next: (s: unknown) => object) => {
      env.state = { ...env.state, ...next(env.state) }
    }
  }
}))
const api = vi.hoisted(() => ({ listServerTopics: vi.fn(), getTopic: vi.fn() }))
vi.mock('../api/topics', () => api)
vi.mock('../../auth/store/authStore', () => ({ useAuthStore: { getState: () => ({}) } }))

const { ApiError } = await import('../../../shared/api/client')
const { syncServerTopics } = await import('./topicSync')
const { useTopicStore } = await import('./topicStore')
const now = new Date().toISOString()

beforeEach(() => {
  vi.clearAllMocks()
  env.open.clear()
  env.state = {
    messagesByRoom: {},
    unreadByRoom: { 'channel:t1': 2 },
    mentionsByRoom: {},
    unreadByServer: { s1: 3 },
    mentionsByServer: {},
    activeRoom: null
  }
  useTopicStore.getState().reset()
  useTopicStore.getState().receive(topic({ last_activity_at: now }))
  api.listServerTopics.mockResolvedValue({ topics: [] })
})

describe('syncServerTopics', () => {
  it('tópico com não lida apagado na queda: sai, com as não lidas dele', async () => {
    api.getTopic.mockRejectedValue(new ApiError(404, 'x'))
    await syncServerTopics('s1')
    expect(useTopicStore.getState().byId).toEqual({})
    expect(env.state).toMatchObject({ unreadByRoom: {}, unreadByServer: { s1: 1 } })
  })

  it('tópico aberto que ainda existe fica como está na tela', async () => {
    env.state.unreadByRoom = {}
    env.open.add('channel:t1')
    api.getTopic.mockResolvedValue(topic({ last_activity_at: now, joined: true }))
    await syncServerTopics('s1')
    expect(useTopicStore.getState().byId.t1.joined).toBe(true)
  })
})
