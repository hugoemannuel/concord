import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { fetchPresence } from '../api/presence'
import { usePresenceStore } from '../store/presenceStore'
import { usePresenceLive } from './usePresenceLive'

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
})
