import { useAuthStore } from '../../auth/store/authStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { countForumPost } from './forumUnread'
import { postFixture as post } from './postFixture'

const arrive = (over = {}) => countForumPost({ type: 'forum:post', payload: { server_id: 's1', channel_id: 'f1', post: post(over) } })
const unread = () => useUnreadStore.getState().byChannel.f1 ?? 0

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'bia' } as never })
  useUnreadStore.getState().reset()
  useActiveRoomStore.getState().reset()
  useNotifySettingsStore.getState().reset()
})

describe('countForumPost', () => {
  it('post de outra pessoa soma no fórum e no servidor; o meu não', () => {
    arrive()
    arrive({ owner_id: 'bia' })
    expect(unread()).toBe(1)
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
  })

  it('com o fórum aberto não conta', () => {
    useActiveRoomStore.getState().enter({ kind: 'channel', id: 'f1' })
    arrive()
    expect(unread()).toBe(0)
  })

  it('fórum silenciado ou em "Só @menções" não conta', () => {
    const settings = { muted: true, muted_until: null, level: 'all' as const, suppress_everyone: false }
    useNotifySettingsStore.setState({ channels: { f1: settings } })
    arrive()
    useNotifySettingsStore.setState({ channels: { f1: { ...settings, muted: false, level: 'mentions' } } })
    arrive()
    expect(unread()).toBe(0)
  })

  it('outros eventos não contam', () => {
    countForumPost({ type: 'message:create', payload: null })
    countForumPost({ type: 'forum:post', payload: null })
    expect(unread()).toBe(0)
  })
})
