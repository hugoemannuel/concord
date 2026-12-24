import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServersStore } from '../store/serversStore'
import { useServersLive } from './useServersLive'

const mockListeners = new Set<(e: WsEvent) => void>()
let mockParams: Record<string, string> = {}
const mockDismissTo = jest.fn()
let mockReconnect: () => void = () => {}
const mockNavigation = { current: { getRootState: () => ({ routes: [{ params: mockParams }] }) } }
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => (mockListeners.add(l), () => mockListeners.delete(l)) }))
jest.mock('../../../shared/api/realtime', () => ({ realtime: { unsubscribe: jest.fn() }, onRealtimeReconnect: (l: () => void) => ((mockReconnect = l), () => {}) }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('expo-router', () => ({ useRouter: () => ({ dismissTo: mockDismissTo }), useNavigationContainerRef: () => mockNavigation }))

const emit = (type: string, payload: object) => act(async () => mockListeners.forEach((l) => l({ type, payload })))

describe('useServersLive', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockListeners.clear()
    mockParams = {}
    useAuthStore.setState({ status: 'signedIn' } as never)
    useServersStore.setState({ servers: [{ id: 's1', name: 'Amigos' }, { id: 's2', name: 'Outro' }], channelsByServer: { s1: [] } } as never)
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'a' }] } })
    useUnreadStore.setState({ byChannel: {}, byServer: { s1: 3 } })
  })

  it('expulso com o servidor aberto: some da lista, avisa e volta para o início', async () => {
    mockParams = { serverId: 's1' }
    await renderHook(() => useServersLive())
    await emit('server:removed', { server_id: 's1', reason: 'kick' })
    expect(useServersStore.getState().servers.map((s) => s.id)).toEqual(['s2'])
    expect(useServerMembersStore.getState().byServer.s1).toBeUndefined()
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
    expect(showToast).toHaveBeenCalledWith('Você foi expulso de “Amigos”.', 'error')
    expect(mockDismissTo).toHaveBeenCalledWith('/')
  })

  it('servidor apagado enquanto se está em outro: some da lista sem tirar da tela nem avisar', async () => {
    mockParams = { serverId: 's2' }
    await renderHook(() => useServersLive())
    await emit('server:delete', { server_id: 's1' })
    expect(useServersStore.getState().servers.map((s) => s.id)).toEqual(['s2'])
    expect(showToast).not.toHaveBeenCalled()
    expect(mockDismissTo).not.toHaveBeenCalled()
  })

  it('entra gente nova na lista de membros já carregada, sem repetir', async () => {
    await renderHook(() => useServersLive())
    await emit('server:member:join', { server_id: 's1', member: { user_id: 'b' } })
    await emit('server:member:update', { server_id: 's1', member: { user_id: 'b', display_name: 'Bia' } })
    expect(useServerMembersStore.getState().byServer.s1).toEqual([{ user_id: 'a' }, { user_id: 'b', display_name: 'Bia' }])
  })

  it('ao reconectar relê a lista de servidores (a expulsão pode ter chegado com o app fechado)', async () => {
    const load = jest.fn().mockResolvedValue(undefined)
    useServersStore.setState({ load })
    await renderHook(() => useServersLive())
    await act(async () => mockReconnect())
    expect(load).toHaveBeenCalledTimes(1)
  })
})
