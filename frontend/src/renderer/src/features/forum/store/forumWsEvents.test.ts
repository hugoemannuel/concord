import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatState } from '../../chat/store/chatStore'
import type { ChatWsContext } from '../../chat/store/wsEvents/context'
import { postFixture as post } from '../lib/postFixture'

vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'eu', username: 'eu' } }) }
}))
const { FORUM_HANDLERS } = await import('./forumWsEvents')
const { useForumPostsStore } = await import('./forumPostsStore')
const { useForumSettingsStore } = await import('./forumSettingsStore')
const { useNotifySettingsStore } = await import('../../notifications/store/notifySettingsStore')
const { useTopicStore } = await import('../../topics/store/topicStore')

let state: ChatState
const ctx = {
  set: (next) => {
    state = { ...state, ...next(state) }
  },
  get: () => state
} as ChatWsContext
const send = (type: string, payload: Record<string, unknown>): void =>
  FORUM_HANDLERS[type](payload, ctx, { type, payload })
const arrive = (extra = {}): void =>
  send('forum:post', { server_id: 's1', channel_id: 'f1', post: post(extra) })

beforeEach(() => {
  state = { unreadByRoom: {}, unreadByServer: {} } as unknown as ChatState
  useForumPostsStore.getState().close()
  useNotifySettingsStore.setState({ servers: {}, channels: {} })
  useTopicStore.getState().reset()
})

describe('forum:post', () => {
  it('conta não lida no fórum e no servidor, como mensagem nova', () => {
    arrive()
    expect(state.unreadByRoom).toEqual({ 'channel:f1': 1 })
    expect(state.unreadByServer).toEqual({ s1: 1 })
    expect(useTopicStore.getState().byId.p1).toBeDefined()
  })

  it('meu post não conta', () => {
    arrive({ owner_id: 'eu' })
    expect(state.unreadByRoom).toEqual({})
  })

  it('com o fórum na tela entra na lista e não conta', () => {
    useForumPostsStore.setState({ channelId: 'f1' })
    arrive()
    expect(state.unreadByRoom).toEqual({})
    expect(useForumPostsStore.getState().list.posts).toHaveLength(1)
  })

  it('fórum silenciado não conta', () => {
    useNotifySettingsStore.setState({
      channels: { f1: { muted: true, muted_until: null, level: 'all', suppress_everyone: false } }
    })
    arrive()
    expect(state.unreadByRoom).toEqual({})
  })

  it('evento sem post é ignorado', () => {
    send('forum:post', { server_id: 's1', channel_id: 'f1' })
    expect(state.unreadByRoom).toEqual({})
  })
})

describe('forum:update', () => {
  it('guarda os ajustes novos', () => {
    const settings = { channel_id: 'f1', guidelines: 'Seja claro', default_sort: 'created', require_tag: true, tags: [] }
    send('forum:update', { server_id: 's1', settings })
    expect(useForumSettingsStore.getState().byForum.f1).toEqual(settings)
    send('forum:update', {})
    expect(Object.keys(useForumSettingsStore.getState().byForum)).toEqual(['f1'])
  })
})
