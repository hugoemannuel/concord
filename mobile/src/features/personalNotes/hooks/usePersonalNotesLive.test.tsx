import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { listFriendNicknames } from '../api/personalNotes'
import { friendNicknames, useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'
import { usePersonalNotesLive } from './usePersonalNotesLive'

jest.mock('expo-secure-store')
jest.mock('../api/personalNotes')
let onEvent: ((e: WsEvent) => void) | null = null
let onReconnect: (() => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((onEvent = l), () => (onEvent = null))) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn((l: () => void) => ((onReconnect = l), () => (onReconnect = null))) }))

const list = jest.mocked(listFriendNicknames)
const emit = (type: string, payload?: unknown) => act(async () => onEvent?.({ type, payload } as WsEvent))
const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }

beforeEach(() => {
  list.mockReset().mockResolvedValue([{ user_id: 'ana', nickname: 'Prima' }])
  useAuthStore.setState({ status: 'signedIn', user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
  useFriendsStore.setState({ friends: [] })
  useFriendNicknameStore.getState().reset()
  usePersonalNoteStore.getState().reset()
})

describe('usePersonalNotesLive', () => {
  it('carrega ao entrar, ao reconectar e quando a amizade muda', async () => {
    await renderHook(() => usePersonalNotesLive())
    expect(friendNicknames()).toEqual({ ana: 'Prima' })
    list.mockResolvedValue([])
    await emit('friend:removed', { user_id: 'ana' })
    expect(friendNicknames()).toEqual({})
    await act(async () => onReconnect?.())
    expect(list).toHaveBeenCalledTimes(3)
    await act(async () => useFriendsStore.setState({ friends: [ana] }))
    expect(list).toHaveBeenCalledTimes(4)
    await act(async () => useFriendsStore.setState({ friends: [{ ...ana, display_name: 'Outro nome' }] }))
    expect(list).toHaveBeenCalledTimes(4)
  })

  it('segue os meus outros aparelhos; nota só a que já foi aberta aqui', async () => {
    await renderHook(() => usePersonalNotesLive())
    await emit('personal:nickname', { user_id: 'ana', nickname: '' })
    expect(friendNicknames()).toEqual({})
    await emit('personal:note', { user_id: 'ana', note: 'x' })
    expect(usePersonalNoteStore.getState().notes).toEqual({})
    usePersonalNoteStore.getState().apply('ana', '')
    await emit('personal:note', { user_id: 'ana', note: 'x' })
    expect(usePersonalNoteStore.getState().notes).toEqual({ ana: 'x' })
    await emit('personal:nickname')
    expect(friendNicknames()).toEqual({})
  })

  it('sair da conta limpa tudo', async () => {
    await renderHook(() => usePersonalNotesLive())
    usePersonalNoteStore.getState().apply('ana', 'segredo')
    await act(async () => useAuthStore.setState({ status: 'signedOut', user: null }))
    expect(friendNicknames()).toEqual({})
    expect(usePersonalNoteStore.getState().notes).toEqual({})
  })

  it('apelido trocado enquanto a lista vinha não volta ao velho; falha mantém o que havia', async () => {
    let release: (v: { user_id: string; nickname: string }[]) => void = () => {}
    list.mockReturnValueOnce(new Promise((r) => (release = r)))
    list.mockResolvedValue([{ user_id: 'ana', nickname: 'Novo' }])
    await renderHook(() => usePersonalNotesLive())
    await emit('personal:nickname', { user_id: 'ana', nickname: 'Novo' })
    await act(async () => release([{ user_id: 'ana', nickname: 'Velho' }]))
    expect(friendNicknames()).toEqual({ ana: 'Novo' })
    list.mockRejectedValue(new Error('offline'))
    await act(async () => onReconnect?.())
    expect(friendNicknames()).toEqual({ ana: 'Novo' })
  })
})
