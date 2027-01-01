import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { drag } from '../../../../tests/mocks/drag'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useBadgeStore } from '../store/badgeStore'
import { BadgeUnlockToast } from './BadgeUnlockToast'

const mockListeners = new Set<(e: WsEvent) => void>()
jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 30, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => (mockListeners.add(l), () => mockListeners.delete(l)) }))

const unlock = (category: string, tier = 1) => ({ category, name: 'Tempo em call', tier, tier_name: 'Locutor', rarity: 'raro' })
const emit = (unlocks: object[]) => act(async () => mockListeners.forEach((l) => l({ type: 'badge:unlock', payload: { user_id: 'eu', unlocks } })))
const ensureBadges = jest.fn(() => Promise.resolve())

/** Como no app: dentro da raiz de gestos. */
const show = () =>
  render(
    <GestureHandlerRootView>
      <BadgeUnlockToast />
    </GestureHandlerRootView>
  )

describe('BadgeUnlockToast', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockListeners.clear()
    useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: '' } })
    useBadgeStore.setState({ modal: null, ensureBadges })
  })

  it('badge nova: mostra o nome, relê as badges e tocar abre nela', async () => {
    await show()
    await emit([unlock('voz')])
    expect(screen.getByText('Badge novo!')).toBeOnTheScreen()
    expect(screen.getByText('Locutor')).toBeOnTheScreen()
    expect(ensureBadges).toHaveBeenCalledWith('eu', true)
    await fireEvent.press(screen.getByRole('button'))
    expect(useBadgeStore.getState().modal).toEqual({ userId: 'eu', name: 'Eu', category: 'voz' })
    expect(screen.queryByText('Badge novo!')).toBeNull()
  })

  it('várias de uma vez contam as badges, não os níveis delas', async () => {
    await show()
    await emit([unlock('voz', 1), unlock('voz', 2), unlock('chat')])
    expect(screen.getByText('2 badges novos!')).toBeOnTheScreen()
    expect(screen.getByText(/e mais 1/)).toBeOnTheScreen()
  })

  it('some sozinha em 5 segundos', async () => {
    jest.useFakeTimers()
    await show()
    await emit([unlock('voz')])
    await act(async () => jest.advanceTimersByTime(5000))
    expect(screen.queryByText('Badge novo!')).toBeNull()
    jest.useRealTimers()
  })

  it('arrastar para cima fecha, sem abrir as badges', async () => {
    await show()
    await emit([unlock('voz')])
    await drag('badge-arrastar', { translationY: -60 })
    expect(screen.queryByText('Badge novo!')).toBeNull()
    expect(useBadgeStore.getState().modal).toBeNull()
  })
})
