import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ApoioView } from '../api/apoio'
import { useApoioStore } from '../store/apoioStore'
import { ApoioAnnouncement } from './ApoioAnnouncement'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const DAY = 86400000
const opened = (msLeft: number): ApoioView => ({ open: true, closed: false, ends_at: new Date(Date.now() + msLeft).toISOString(), top: [], my_position: 0, my_total_cents: 0, can_donate: true, blocked: '' })
const props = { onClose: jest.fn(), onOpen: jest.fn() }

beforeEach(() => {
  jest.clearAllMocks()
  useApoioStore.getState().reset()
})

it('mostra a campanha, com o prazo no canto', async () => {
  useApoioStore.setState({ view: opened(3 * DAY - 1000) })
  await render(<ApoioAnnouncement {...props} />)
  expect(screen.getByText('Um coração que nunca mais vai existir')).toBeOnTheScreen()
  expect(screen.getByText('Fecha em 3 dias')).toBeOnTheScreen()
  expect(screen.getByText('Pix na hora, a partir de R$ 2')).toBeOnTheScreen()
  await act(async () => useApoioStore.setState({ view: opened(DAY - 1000) }))
  expect(screen.getByText('Fecha hoje')).toBeOnTheScreen()
})

it('"Quero apoiar" abre a janela do apoio antes de fechar; "Agora não" só fecha', async () => {
  useApoioStore.setState({ view: opened(DAY) })
  await render(<ApoioAnnouncement {...props} />)
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Agora não' })))
  expect(useApoioStore.getState().open).toBe(false)
  props.onClose.mockImplementationOnce(() => expect(useApoioStore.getState().open).toBe(true))
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Quero apoiar' })))
  expect(props.onClose).toHaveBeenCalledTimes(2)
})
