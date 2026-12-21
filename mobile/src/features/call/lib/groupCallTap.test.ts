import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { handleGroupCallTap, isGroupCallNotification } from './groupCallTap'
import { ringGroupInvite } from './groupInvite'

const data = { type: 'dm', conversation_type: 'group', conversation_id: 'g1', call_id: 'c1', name: 'Turma', caller_id: 'u1', caller_name: 'Ana' }
const running = (ringing: string[]) => [{ conversation_id: 'g1', call_id: 'c1', participants: ['u1'], ringing }]
const tap = (list: () => Promise<never[]>) => handleGroupCallTap(data, { listGroupCalls: list as never, meId: () => 'me' })
const ringingNow = () => useIncomingCallStore.getState().call

beforeEach(() => {
  useIncomingCallStore.getState().clear()
  useCallNoticeStore.getState().dismiss()
  useConversationsStore.setState({ conversations: [] })
  useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})

describe('toque no push da chamada em grupo', () => {
  it('só a mensagem de grupo com o id da chamada é uma ligação', () => {
    expect(isGroupCallNotification(data)).toBe(true)
    expect(isGroupCallNotification({ ...data, call_id: undefined })).toBe(false)
    expect(isGroupCallNotification({ type: 'call_invite', call_id: 'c1' })).toBe(false)
    expect(isGroupCallNotification(undefined)).toBe(false)
  })

  it('ainda toca para mim: a tela de atender, com o grupo e quem ligou', async () => {
    await tap(async () => running(['me']) as never)
    expect(ringingNow()).toEqual({
      callId: 'c1', conversationId: 'g1', initiator: { id: 'u1', username: '', display_name: 'Ana' }, group: { name: 'Turma', iconUrl: null }
    })
  })

  it('parou de tocar, mas a chamada segue: sem tela de atender nem "perdida"', async () => {
    await tap(async () => running([]) as never)
    expect(ringingNow()).toBeNull()
    expect(useCallNoticeStore.getState().message).toBeNull()
  })

  it('acabou: chamada perdida; sem rede: nada', async () => {
    await tap(async () => [])
    expect(useCallNoticeStore.getState().message).toBe('Chamada perdida de Turma')
    useCallNoticeStore.getState().dismiss()
    await tap(async () => Promise.reject(new Error('rede')))
    expect(useCallNoticeStore.getState().message).toBeNull()
  })
})

describe('convite do grupo com o app aberto', () => {
  const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }
  const invite = { call_id: 'c1', type: 'group' as const, initiator: ana, conversation_id: 'g1', conversation_name: '' }

  it('grupo sem nome aparece pelos nomes, como na lista', () => {
    useConversationsStore.setState({
      conversations: [{ id: 'g1', type: 'group', name: '', icon_url: '/i.png', members: [ana, { id: 'me' }, { id: 'u2', username: 'bia', display_name: 'Bia' }] } as never]
    })
    ringGroupInvite(invite)
    expect(ringingNow()?.group).toEqual({ name: 'Ana, Bia', iconUrl: '/i.png' })
  })

  it('fora da lista e sem nome: "Grupo"; sem conversa, não toca', () => {
    ringGroupInvite(invite)
    expect(ringingNow()?.group).toEqual({ name: 'Grupo', iconUrl: null })
    useIncomingCallStore.getState().clear()
    ringGroupInvite({ ...invite, conversation_id: null })
    expect(ringingNow()).toBeNull()
  })
})
