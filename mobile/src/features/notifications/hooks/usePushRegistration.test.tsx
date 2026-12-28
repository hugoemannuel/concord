import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'

const mockStart = jest.fn().mockResolvedValue(undefined)
const mockStop = jest.fn()
const mockForget = jest.fn().mockResolvedValue(undefined)
jest.mock('../lib/pushSession', () => ({ pushRegistration: { start: () => mockStart(), stop: () => mockStop(), forget: () => mockForget() } }))
const mockSilence = jest.fn()
jest.mock('../lib/expoPush', () => ({ silenceForeground: () => mockSilence() }))

import { useNotificationPrefsStore } from '../store/notificationPrefsStore'
import { usePushRegistration } from './usePushRegistration'

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ status: 'loading' })
})

describe('usePushRegistration', () => {
  it('silencia o banner em primeiro plano ao montar', async () => {
    await renderHook(() => usePushRegistration())
    expect(mockSilence).toHaveBeenCalled()
  })

  it('só registra o aparelho com a sessão aberta', async () => {
    await renderHook(() => usePushRegistration())
    expect(mockStart).not.toHaveBeenCalled()
    await act(async () => useAuthStore.setState({ status: 'signedIn' }))
    expect(mockStart).toHaveBeenCalledTimes(1)
  })

  it('desligar os avisos neste aparelho tira o registro do servidor; ligar registra de novo', async () => {
    useAuthStore.setState({ status: 'signedIn' })
    await renderHook(() => usePushRegistration())
    await act(async () => useNotificationPrefsStore.getState().setEnabled(false))
    expect(mockForget).toHaveBeenCalledTimes(1)
    await act(async () => useNotificationPrefsStore.getState().setEnabled(true))
    expect(mockStart).toHaveBeenCalledTimes(2)
  })

  it('ao sair da conta para de ouvir o token', async () => {
    useAuthStore.setState({ status: 'signedIn' })
    const { unmount } = await renderHook(() => usePushRegistration())
    await unmount()
    expect(mockStop).toHaveBeenCalled()
  })
})
