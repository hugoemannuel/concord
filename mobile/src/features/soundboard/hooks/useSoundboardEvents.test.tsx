import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'

let mockListener: ((e: { type: string; payload: unknown }) => void) | null = null
const mockOff = jest.fn()
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (l: typeof mockListener) => {
    mockListener = l
    return mockOff
  }
}))
const mockHandle = jest.fn()
const mockStop = jest.fn()
jest.mock('../lib/soundboardEvents', () => ({
  handleSoundboardEvent: (e: unknown) => mockHandle(e),
  stopSoundboard: () => mockStop(),
  startSoundboardSync: () => () => {}
}))
const mockHydrate = jest.fn(() => Promise.resolve())
jest.mock('../store/soundboardStore', () => ({ useSoundboardStore: { getState: () => ({ hydrate: mockHydrate }) } }))

import { useSoundboardEvents } from './useSoundboardEvents'

beforeEach(() => {
  jest.clearAllMocks()
  mockListener = null
  useCallSessionStore.getState().reset()
  useAuthStore.setState({ status: 'signedIn' })
})

describe('useSoundboardEvents', () => {
  it('logado: lê o volume salvo e repassa os eventos', async () => {
    const { unmount } = await renderHook(() => useSoundboardEvents())
    expect(mockHydrate).toHaveBeenCalled()
    mockListener?.({ type: 'call:soundboard', payload: {} })
    expect(mockHandle).toHaveBeenCalledWith({ type: 'call:soundboard', payload: {} })
    await unmount()
    expect(mockOff).toHaveBeenCalled()
  })

  it('deslogado: não escuta', async () => {
    useAuthStore.setState({ status: 'signedOut' })
    const { unmount } = await renderHook(() => useSoundboardEvents())
    expect(mockListener).toBeNull()
    await unmount()
  })

  it('a chamada acabou: para os sons', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active' })
    const { unmount } = await renderHook(() => useSoundboardEvents())
    mockStop.mockClear()
    await act(async () => useCallSessionStore.getState().reset())
    expect(mockStop).toHaveBeenCalledTimes(1)
    await unmount()
  })
})
