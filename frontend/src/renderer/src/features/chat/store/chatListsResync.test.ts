import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const stores = vi.hoisted(() => ({
  fetchServers: vi.fn(async () => {}),
  fetchChannels: vi.fn(async () => {}),
  loadAll: vi.fn(async () => {}),
  loadMe: vi.fn(async () => {}),
  same: true
}))
vi.mock('../../auth/lib/sessionGuard', () => ({ sessionGuard: () => () => stores.same }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: { getState: () => ({ ...stores, currentServer: { id: 's1' } }) }
}))
vi.mock('../../friends/store/friendStore', () => ({ useFriendStore: { getState: () => stores } }))
vi.mock('../../levels/store/levelStore', () => ({ useLevelStore: { getState: () => stores } }))

import { cancelListsResync, listsResyncDelay, scheduleListsResync } from './chatListsResync'

const chat = {
  presence: { ana: true },
  channelsByServer: { s1: [] },
  fetchConversations: vi.fn(async () => {}),
  fetchPresenceFor: vi.fn(async () => {}),
  fetchChannelsForServers: vi.fn(async () => {})
}
const LATEST = listsResyncDelay(() => 1)

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  stores.same = true
})
afterEach(() => {
  cancelListsResync()
  vi.useRealTimers()
})

describe('releitura das listas depois de reconectar', () => {
  it('espera os outros voltarem e espalha os apps em alguns segundos', () => {
    expect(listsResyncDelay(() => 0)).toBe(3000)
    expect(LATEST).toBe(6000)
  })

  it('relê tudo uma vez, mesmo com quedas seguidas', () => {
    scheduleListsResync(() => chat)
    scheduleListsResync(() => chat)
    expect(chat.fetchPresenceFor).not.toHaveBeenCalled()
    vi.advanceTimersByTime(LATEST)
    expect(chat.fetchPresenceFor).toHaveBeenCalledExactlyOnceWith(['ana'])
    expect(stores.fetchChannels).toHaveBeenCalledExactlyOnceWith('s1')
    expect(stores.loadAll).toHaveBeenCalledOnce()
  })

  it('saiu ou trocou de conta antes da hora: não relê nada', () => {
    scheduleListsResync(() => chat)
    stores.same = false
    vi.advanceTimersByTime(LATEST)
    expect(chat.fetchConversations).not.toHaveBeenCalled()
  })
})
