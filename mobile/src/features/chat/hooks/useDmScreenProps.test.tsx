import { act, renderHook } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import { callController } from '../../call/lib/callRuntime'
import { useGroupCallStore } from '../../call/store/groupCallStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useDmScreenProps } from './useDmScreenProps'

jest.mock('expo-router', () => ({ useRouter: jest.fn() }))
jest.mock('../../call/lib/callRuntime', () => ({
  callController: { callDm: jest.fn().mockResolvedValue(undefined), joinGroup: jest.fn().mockResolvedValue(undefined) }
}))
jest.mock('../../profile/hooks/useOpenProfile', () => ({ useOpenProfile: () => jest.fn() }))

const push = jest.fn()
const back = jest.fn()
const peer = { id: 'u9', username: 'zed', display_name: 'Zed' }
const conversation = { id: 'd1', type: 'dm', name: '', other_user: peer, members: [], unread_count: 0, created_at: '', updated_at: '' }

describe('useDmScreenProps', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useRouter).mockReturnValue({ push, back, canGoBack: () => true } as never)
    useConversationsStore.setState({ conversations: [conversation as never], status: 'ready' })
  })

  it('DM 1 a 1: chat com a outra pessoa; ligar inicia a chamada privada e abre a tela da chamada', async () => {
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'd1', name: 'Zed', type: 'dm' }))
    expect(result.current).toMatchObject({ variant: 'dm', id: 'd1', title: 'Zed', peerId: 'u9' })
    result.current.onCall!()
    expect(callController.callDm).toHaveBeenCalledWith({ id: 'd1', name: 'Zed' })
    expect(push).toHaveBeenCalledWith('/chamada')
  })

  it('DM com um bot: sem ligar', async () => {
    useConversationsStore.setState({ conversations: [{ ...conversation, other_user: { ...peer, is_bot: true } } as never] })
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'd1', type: 'dm' }))
    expect(result.current.onCall).toBeUndefined()
  })

  it('grupo: variante de grupo e sem a outra pessoa', async () => {
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'd1', name: 'DEVS', type: 'group' }))
    expect(result.current).toMatchObject({ variant: 'group', peerId: undefined })
  })

  it('o título é o apelido que dei; tirado o apelido, volta o nome, mesmo com ele na URL', async () => {
    useFriendNicknameStore.setState({ nicknames: { u9: 'Primo' } })
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'd1', name: 'Primo', type: 'dm' }))
    expect(result.current.title).toBe('Primo')
    await act(async () => useFriendNicknameStore.getState().reset())
    expect(result.current.title).toBe('Zed')
  })

  it('sem nome na URL e fora da lista usa "conversa"; voltar volta', async () => {
    useConversationsStore.setState({ conversations: [] })
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'd1' }))
    expect(result.current.title).toBe('conversa')
    result.current.onCall!()
    expect(callController.callDm).toHaveBeenCalledWith({ id: 'd1', name: 'conversa' })
    result.current.onBack()
    expect(back).toHaveBeenCalled()
  })
})

describe('useDmScreenProps: grupo', () => {
  const group = { id: 'g1', type: 'group', name: 'Galera', members: [], unread_count: 0, created_at: '', updated_at: '' }

  it('o título vem da lista (renomear atualiza) e há o botão de detalhes', async () => {
    jest.mocked(useRouter).mockReturnValue({ push, back, canGoBack: () => true } as never)
    useConversationsStore.setState({ conversations: [group as never] })
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'g1', name: 'Nome antigo', type: 'group' }))
    expect(result.current.title).toBe('Galera')
    expect(result.current.headerTools).toBeTruthy()
  })

  it('ligar no grupo começa a chamada; com uma em andamento, entra nela', async () => {
    jest.mocked(useRouter).mockReturnValue({ push, back, canGoBack: () => true } as never)
    useConversationsStore.setState({ conversations: [group as never] })
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'g1', type: 'group' }))
    result.current.onCall!()
    expect(callController.joinGroup).toHaveBeenLastCalledWith({ id: 'g1', name: 'Galera' }, undefined)
    expect(push).toHaveBeenCalledWith('/chamada')
    await act(async () => useGroupCallStore.getState().apply({ conversation_id: 'g1', call_id: 'c1', participants: ['u1'], ringing: [] }))
    result.current.onCall!()
    expect(callController.joinGroup).toHaveBeenLastCalledWith({ id: 'g1', name: 'Galera' }, 'c1')
    expect(result.current.banner).toBeTruthy()
  })

  it('DM 1 a 1 não tem botão de detalhes do grupo', async () => {
    jest.mocked(useRouter).mockReturnValue({ push, back, canGoBack: () => true } as never)
    const { result } = await renderHook(() => useDmScreenProps({ conversationId: 'd1', name: 'Zed', type: 'dm' }))
    expect(result.current.headerTools).toBeUndefined()
  })
})
