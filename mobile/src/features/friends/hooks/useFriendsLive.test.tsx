import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../store/friendsStore'
import { useFriendsLive } from './useFriendsLive'

let mockReconnect: () => void = () => {}
const mockListeners = new Set<(e: WsEvent) => void>()
jest.mock('expo-secure-store')
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => (mockListeners.add(l), () => mockListeners.delete(l)) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: (l: () => void) => ((mockReconnect = l), () => {}) }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

const load = jest.fn(() => Promise.resolve())
const ana = { id: 'a', username: 'ana', display_name: 'Ana' }
const emit = (type: string, payload: object = { user: ana }) => act(async () => mockListeners.forEach((l) => l({ type, payload })))

describe('useFriendsLive', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockListeners.clear()
    useFriendsStore.setState({ load })
    useAuthStore.setState({ status: 'signedIn' } as never)
  })

  it('carrega ao entrar, para o número de pedidos aparecer sem abrir a tela', async () => {
    await renderHook(() => useFriendsLive())
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('pedido e aceite avisam; recusa, cancelamento, remoção e bloqueio só atualizam', async () => {
    await renderHook(() => useFriendsLive())
    await emit('friend:request')
    expect(showToast).toHaveBeenLastCalledWith('Ana (@ana) te enviou um pedido de amizade')
    await emit('friend:request:accepted')
    expect(showToast).toHaveBeenLastCalledWith('Ana aceitou seu pedido de amizade')
    for (const type of ['friend:request:declined', 'friend:request:cancelled', 'friend:removed', 'relationship:blocked', 'relationship:unblocked']) await emit(type)
    expect(showToast).toHaveBeenCalledTimes(2)
    expect(load).toHaveBeenCalledTimes(8)
  })

  it('outros eventos não recarregam', async () => {
    await renderHook(() => useFriendsLive())
    await emit('message:create')
    await emit('presence:update')
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('ao reconectar, recarrega (cobre pedidos perdidos)', async () => {
    await renderHook(() => useFriendsLive())
    await act(async () => mockReconnect())
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('fora da conta não ouve nada', async () => {
    useAuthStore.setState({ status: 'signedOut' } as never)
    await renderHook(() => useFriendsLive())
    await emit('friend:request')
    expect(load).not.toHaveBeenCalled()
  })
})
