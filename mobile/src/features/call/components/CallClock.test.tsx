import { act, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallClockStore } from '../store/callClockStore'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { CallClock } from './CallClock'
import { TileQuality } from './TileQuality'

jest.mock('expo-secure-store')

describe('CallClock', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: 100_000 })
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'me', display_name: 'Eu', email: 'a@b.co' } })
    useConnectionQualityStore.getState().reset()
  })
  afterEach(() => jest.useRealTimers())

  it('parado: nada', async () => {
    useCallClockStore.setState({ startedAt: null })
    await render(<CallClock />)
    expect(screen.queryByText(/\d\d:\d\d/)).toBeNull()
  })

  it('conta os segundos e mostra a minha conexão', async () => {
    useCallClockStore.setState({ startedAt: 100_000 - 65_000 })
    useConnectionQualityStore.getState().set('me', 'good')
    await render(<CallClock />)
    expect(screen.getByText('01:05')).toBeOnTheScreen()
    expect(screen.getByLabelText('Sua conexão está boa.')).toBeOnTheScreen()
    await act(async () => {
      jest.advanceTimersByTime(2000)
    })
    expect(screen.getByText('01:07')).toBeOnTheScreen()
  })
})

describe('TileQuality', () => {
  beforeEach(() => useConnectionQualityStore.getState().reset())

  it('só aparece com conexão ruim', async () => {
    useConnectionQualityStore.getState().set('u2', 'good')
    const { rerender } = await render(<TileQuality userId="u2" name="Bia" />)
    expect(screen.queryByLabelText(/Bia/)).toBeNull()
    await act(async () => useConnectionQualityStore.getState().set('u2', 'poor'))
    await rerender(<TileQuality userId="u2" name="Bia" />)
    expect(screen.getByLabelText('A conexão de Bia está ruim: a voz pode falhar ou chegar atrasada.')).toBeOnTheScreen()
    expect(screen.getByTestId('qualidade-poor')).toBeOnTheScreen()
  })
})
