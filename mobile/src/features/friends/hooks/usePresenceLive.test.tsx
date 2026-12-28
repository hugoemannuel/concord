import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { fetchPresence } from '../api/presence'
import { usePresenceStore } from '../store/presenceStore'
import { usePresenceLive } from './usePresenceLive'

jest.mock('expo-secure-store')
jest.mock('../api/presence', () => ({ fetchPresence: jest.fn() }))
let mockWs: ((event: WsEvent) => void) | null = null
let mockReconnect: (() => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (event: WsEvent) => void) => ((mockWs = l), jest.fn()) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: (l: () => void) => ((mockReconnect = l), jest.fn()) }))

describe('usePresenceLive', () => {
  // Regressão: só a lista de DMs seguia os status; com um servidor aberto, Amigos e membros ficavam parados.
  it('segue os status em qualquer tela e relê os conhecidos ao reconectar', async () => {
    jest.mocked(fetchPresence).mockResolvedValue({ u1: 'offline' })
    await renderHook(() => usePresenceLive(true))
    await act(async () => mockWs?.({ type: 'presence:update', payload: { user_id: 'u1', status: 'dnd' } }))
    expect(usePresenceStore.getState().statuses).toEqual({ u1: 'dnd' })
    await act(async () => mockReconnect?.())
    expect(fetchPresence).toHaveBeenCalledWith(['u1'])
    expect(usePresenceStore.getState().statuses).toEqual({ u1: 'offline' })
  })

  // Regressão: "Não perturbe" ligado no computador não chegava ao celular, que continuava avisando.
  it('o meu status trocado em outro aparelho vale aqui', async () => {
    useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.co', status: 'online' } })
    await renderHook(() => usePresenceLive(true))
    await act(async () => mockWs?.({ type: 'presence:update', payload: { user_id: 'eu', status: 'dnd' } }))
    expect(useAuthStore.getState().user?.status).toBe('dnd')
    await act(async () => mockWs?.({ type: 'presence:update', payload: { user_id: 'eu', status: 'offline' } }))
    expect(useAuthStore.getState().user?.status).toBe('invisible')
  })
})
