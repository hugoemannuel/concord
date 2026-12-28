import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useXpStatusStore } from '../store/xpStatusStore'

let mockWs: ((event: WsEvent) => void) | null = null
const mockSend = jest.fn()

jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (listener: (event: WsEvent) => void) => {
    mockWs = listener
    return () => {
      mockWs = null
    }
  }
}))
jest.mock('../../../shared/api/realtime', () => ({
  realtime: { sendEvent: (t: string, p: unknown) => mockSend(t, p) }
}))

import { useXpStatusEvents } from './useXpStatusEvents'

beforeEach(() => {
  jest.clearAllMocks()
  mockWs = null
  useXpStatusStore.getState().reset()
  useCallSessionStore.getState().reset()
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
  useVoiceControlsStore.setState({ muted: false, deafened: false, mutedBeforeDeafen: false })
  useAuthStore.setState({ status: 'signedIn' })
})

afterEach(() => {
  useXpStatusStore.getState().reset()
})

describe('useXpStatusEvents', () => {
  it('repassa voice:xp_status, limpa call anterior e reseta ao deslogar', async () => {
    await renderHook(() => useXpStatusEvents())
    act(() => mockWs?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'afk' } }))
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('afk')

    await act(async () => useCallSessionStore.getState().setCallId('c2'))
    expect(useXpStatusStore.getState().pausedByCall.c1).toBeUndefined()

    act(() => mockWs?.({ type: 'voice:xp_status', payload: { call_id: 'c2', earning: false, reason: 'afk' } }))
    await act(async () => useAuthStore.setState({ status: 'signedOut' }))
    expect(useXpStatusStore.getState().pausedByCall).toEqual({})
  })

  it('limpa pausa muted imediatamente ao desmutar na mesma call', async () => {
    useVoiceControlsStore.setState({ muted: true, deafened: false })
    await renderHook(() => useXpStatusEvents())
    act(() => mockWs?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'muted' } }))
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('muted')

    await act(async () => useVoiceControlsStore.setState({ muted: false }))
    expect(useXpStatusStore.getState().pausedByCall.c1).toBeUndefined()
  })

  it('reenvia call:voice quando o servidor diz muted mas o aparelho está aberto', async () => {
    await renderHook(() => useXpStatusEvents())
    act(() => mockWs?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'muted' } }))
    expect(mockSend).toHaveBeenCalledTimes(1)
    expect(mockSend).toHaveBeenCalledWith('call:voice', { call_id: 'c1', muted: false, deafened: false })
  })

  it('não reenvia call:voice quando está mutado localmente', async () => {
    useVoiceControlsStore.setState({ muted: true, deafened: false })
    await renderHook(() => useXpStatusEvents())
    act(() => mockWs?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'muted' } }))
    expect(mockSend).not.toHaveBeenCalled()
  })
})
