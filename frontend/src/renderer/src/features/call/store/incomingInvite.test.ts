import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ conversations: [] as unknown[], notify: vi.fn() }))
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: { getState: () => ({ conversations: mocks.conversations }) }
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'me' } }) }
}))
vi.mock('../../notifications/lib/notifications', async (original) => ({
  ...(await original<object>()),
  notifyDesktop: mocks.notify
}))

import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useIncomingCallStore } from './incomingCallStore'
import { ringInvite } from './incomingInvite'

const ana = { id: 'ana', username: 'ana', display_name: 'Ana Souza' }
const ringing = (): unknown => useIncomingCallStore.getState().call

describe('ringInvite', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.conversations = []
    useIncomingCallStore.getState().clear()
    useFriendNicknameStore.setState({ nicknames: { ana: 'Prima' } })
  })

  it('DM: toca como sempre', () => {
    ringInvite({ call_id: 'c1', type: 'dm', initiator: ana, conversation_id: 'd1' })
    expect(ringing()).toEqual({ callId: 'c1', conversationId: 'd1', initiator: ana })
    expect(mocks.notify.mock.calls[0][0]).toMatchObject({ title: 'Prima está te ligando', route: '/dm/ana' })
  })

  it('grupo: o nome dele e quem está ligando, com o apelido que dei', () => {
    ringInvite({
      call_id: 'c1', type: 'group', initiator: ana, conversation_id: 'g1', conversation_name: 'Turma'
    })
    expect(ringing()).toMatchObject({ group: { name: 'Turma', iconUrl: null } })
    expect(mocks.notify.mock.calls[0][0]).toMatchObject({
      title: 'Prima está ligando para Turma',
      route: '/dm/c/g1'
    })
  })

  it('grupo sem nome: os nomes de quem está nele, como na lista', () => {
    mocks.conversations = [
      {
        id: 'g1', type: 'group', name: '', icon_url: '/i.png',
        members: [ana, { id: 'me', username: 'me', display_name: 'Eu' }, { id: 'bia', username: 'bia', display_name: 'Bia' }]
      }
    ]
    ringInvite({ call_id: 'c1', type: 'group', initiator: ana, conversation_id: 'g1', conversation_name: '' })
    expect(ringing()).toMatchObject({ group: { name: 'Prima, Bia', iconUrl: '/i.png' } })
  })

  it('tipo desconhecido não toca', () => {
    ringInvite({ call_id: 'c1', type: 'channel', initiator: ana })
    ringInvite({ call_id: 'c1', type: 'novo', initiator: ana, conversation_id: 'x' })
    expect(ringing()).toBeNull()
    expect(mocks.notify).not.toHaveBeenCalled()
  })
})
