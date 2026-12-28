import { act, renderHook } from '@testing-library/react-native'
import * as Notifications from 'expo-notifications'
import { AppState } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useTrayCleanup } from './useTrayCleanup'

jest.mock('expo-notifications', () => ({ getPresentedNotificationsAsync: jest.fn(), dismissNotificationAsync: jest.fn().mockResolvedValue(undefined) }))

const shown = (identifier: string, data: object | null) => ({ request: { identifier, content: { data } } })

describe('useTrayCleanup', () => {
  // Regressão: a pessoa lia a conversa e os avisos dela continuavam na bandeja.
  it('abrir a conversa tira os avisos dela, e só os dela', async () => {
    AppState.currentState = 'active'
    useAuthStore.setState({ status: 'signedIn' })
    useActiveRoomStore.getState().reset()
    const tray = [
      shown('n1', { type: 'dm', conversation_id: 'c1' }),
      shown('n2', { type: 'dm', conversation_id: 'c2' }),
      shown('n3', { type: 'mention', channel_id: 'c1' }),
      shown('n4', { type: 'call_invite', conversation_id: 'c1' }),
      shown('n5', null)
    ]
    jest.mocked(Notifications.getPresentedNotificationsAsync).mockResolvedValue(tray as never)
    await renderHook(() => useTrayCleanup())
    expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled()
    await act(async () => useActiveRoomStore.getState().enter({ kind: 'conversation', id: 'c1' }))
    expect(jest.mocked(Notifications.dismissNotificationAsync).mock.calls).toEqual([['n1']])
  })
})
