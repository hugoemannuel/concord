import { act, renderHook, waitFor } from '@testing-library/react-native'

jest.mock('../../auth/lib/secureTokens', () => ({ loadTokens: jest.fn(), saveTokens: jest.fn(), clearTokens: jest.fn() }))
jest.mock('../../call/lib/callRuntime', () => ({ callController: { leave: jest.fn() } }))
let mockReconnect: (() => void) | null = null
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (listener: () => void) => {
    mockReconnect = listener
    return () => (mockReconnect = null)
  }
}))
const mockPasses = jest.fn()
jest.mock('../api/guestInvites', () => ({ getGuestPasses: () => mockPasses() }))
const mockState = jest.fn()
jest.mock('../../call/api/calls', () => ({ getCallState: (id: string) => mockState(id) }))

import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useGuestRosterStore } from '../store/guestRosterStore'
import { useGuestVisitsStore } from '../store/guestVisitsStore'
import { useGuestsLive } from './useGuestsLive'

const pass = { server_id: 's', server_name: 'BH RX', channel_id: 'c', channel_name: 'Sala', expires_at: '2099-01-01T00:00:00Z', can_speak: true, can_stream: false }

beforeEach(() => {
  jest.clearAllMocks()
  mockPasses.mockResolvedValue([pass])
  mockState.mockResolvedValue({ call: { id: 'k', server_id: 's' }, participants: [{ user_id: 'v', guest_of: 's' }, { user_id: 'm' }] })
  useCallSessionStore.getState().reset()
  useGuestVisitsStore.getState().reset()
})

it('com conta: lê as visitas ao entrar e quando a conexão volta; ao sair, esquece', async () => {
  useAuthStore.setState({ status: 'signedIn' })
  await renderHook(() => useGuestsLive())
  await waitFor(() => expect(useGuestVisitsStore.getState().visits).toEqual([pass]))
  mockPasses.mockResolvedValue([])
  await act(async () => mockReconnect?.())
  expect(useGuestVisitsStore.getState()).toMatchObject({ visits: [], loaded: true })
  await act(async () => useAuthStore.setState({ status: 'signedOut' }))
  expect(useGuestVisitsStore.getState().loaded).toBe(false)
})

it('sem resposta, mantém as visitas e marca que já tentou ler', async () => {
  mockPasses.mockRejectedValue(new Error('rede'))
  useAuthStore.setState({ status: 'signedIn' })
  await renderHook(() => useGuestsLive())
  await waitFor(() => expect(useGuestVisitsStore.getState().loaded).toBe(true))
})

it('visitante sem conta não pede a lista de visitas', async () => {
  useAuthStore.setState({ status: 'guest' })
  await renderHook(() => useGuestsLive())
  expect(mockPasses).not.toHaveBeenCalled()
})

it('na call de canal, sabe quem é visitante; fora dela, ninguém', async () => {
  useAuthStore.setState({ status: 'signedIn' })
  await renderHook(() => useGuestsLive())
  await act(async () => useCallSessionStore.getState().begin({ callId: 'k', kind: 'channel', phase: 'active', serverId: 's' }))
  await waitFor(() => expect(useGuestRosterStore.getState().ids).toEqual(['v']))
  await act(async () => useCallSessionStore.getState().reset())
  expect(useGuestRosterStore.getState().ids).toEqual([])
})
