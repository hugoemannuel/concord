import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useGroupCallStore } from '../store/groupCallStore'
import { useIncomingCallStore } from '../store/incomingCallStore'

let mockWs: ((e: { type: string; payload: unknown }) => void) | null = null
let mockOpen: (() => void) | null = null
const mockList = jest.fn()
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: typeof mockWs) => ((mockWs = l), () => {}) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeOpen: (l: typeof mockOpen) => ((mockOpen = l), () => {}) }))
jest.mock('../api/calls', () => ({ listGroupCalls: () => mockList() }))

import { useCallStatus } from './useCallStatus'
import { useGroupCall, useGroupCallsLive, useInGroupCall } from './useGroupCalls'

const payload = { conversation_id: 'g1', call_id: 'c1', participants: ['u1'], ringing: ['me'] }
const ring = () =>
  useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'g1', initiator: { id: 'u1', username: 'ana', display_name: 'Ana' }, group: { name: 'Turma', iconUrl: null } })

beforeEach(() => {
  mockList.mockResolvedValue([payload])
  useCallSessionStore.getState().reset()
  useIncomingCallStore.getState().clear()
  useGroupCallStore.getState().replaceAll([])
  useAuthStore.setState({ status: 'signedIn', user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})

it('acompanha a chamada do grupo e para o toque quando atendo em outro aparelho', async () => {
  const { result } = await renderHook(() => (useGroupCallsLive(), useGroupCall('g1')))
  await act(async () => {})
  expect(result.current?.callId).toBe('c1')
  await act(async () => ring())
  await act(async () => mockWs?.({ type: 'call:group', payload: { ...payload, participants: ['u1', 'me'], ringing: [] } }))
  expect(useIncomingCallStore.getState().call).toBeNull()
  expect(result.current?.participants).toEqual(['u1', 'me'])
})

it('ao reconectar relê a lista; sair da conta esquece', async () => {
  const { result } = await renderHook(() => (useGroupCallsLive(), useGroupCall('g1')))
  await act(async () => ring())
  mockList.mockResolvedValue([])
  await act(async () => mockOpen?.())
  expect(result.current).toBeUndefined()
  expect(useIncomingCallStore.getState().call).toBeNull()
  mockList.mockResolvedValue([payload])
  await act(async () => mockOpen?.())
  expect(result.current).toBeDefined()
  await act(async () => useAuthStore.setState({ status: 'signedOut' }))
  expect(result.current).toBeUndefined()
})

it('estou na chamada do grupo, e o texto dela', async () => {
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'group', phase: 'connecting', conversationId: 'g1' })
  const { result } = await renderHook(() => ({ inCall: useInGroupCall('g1'), other: useInGroupCall('g2'), alone: useCallStatus(1), three: useCallStatus(3) }))
  expect(result.current).toEqual({ inCall: true, other: false, alone: 'Conectando…', three: 'Conectando…' })
  await act(async () => useCallSessionStore.getState().setPhase('active'))
  expect(result.current).toMatchObject({ alone: '1 pessoa na chamada', three: '3 pessoas na chamada' })
  await act(async () => useGroupCallStore.getState().apply(payload))
  expect(result.current).toMatchObject({ alone: 'Chamando…', three: '3 pessoas na chamada' })
})
