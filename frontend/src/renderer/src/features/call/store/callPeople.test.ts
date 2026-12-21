import { beforeEach, describe, expect, it, vi } from 'vitest'

const info = vi.hoisted(() => vi.fn())
const notify = vi.hoisted(() => vi.fn())
const servers = vi.hoisted(() => ({ nicknames: { s1: { ana: 'Aninha' } } }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { info } }))
vi.mock('../../servers/store/serverStore', () => ({ useServerStore: { getState: () => servers } }))
vi.mock('../../notifications/lib/notifications', async (original) => ({
  ...(await original<typeof import('../../notifications/lib/notifications')>()),
  notifyDesktop: notify
}))

import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { announceDeclined, callName, notifyDirectCall } from './callPeople'

const ana = { id: 'ana', username: 'ana01', display_name: 'Ana Souza' }

beforeEach(() => {
  vi.clearAllMocks()
  useFriendNicknameStore.setState({ nicknames: { ana: 'Prima' } })
})

describe('callName', () => {
  it('chamada direta: o apelido que dei; canal: o do servidor, nunca o de amigo', () => {
    expect(callName({ type: 'dm', serverId: null }, ana)).toBe('Prima')
    expect(callName({ type: 'channel', serverId: 's1' }, ana)).toBe('Aninha')
    expect(callName({ type: 'channel', serverId: 's2' }, ana)).toBe('Ana Souza')
    expect(callName({ type: 'channel', serverId: null }, ana)).toBe('Ana Souza')
    expect(callName({ type: null, serverId: null }, undefined, 'Alguém')).toBe('Alguém')
  })
})

describe('avisos da chamada direta', () => {
  it('quem está ligando e quem recusou aparecem pelo apelido', () => {
    notifyDirectCall(ana)
    expect(notify.mock.calls[0][0]).toMatchObject({ title: 'Prima está te ligando', route: '/dm/ana' })
    announceDeclined(ana)
    expect(info).toHaveBeenCalledWith('Prima recusou a chamada.')
  })
})
