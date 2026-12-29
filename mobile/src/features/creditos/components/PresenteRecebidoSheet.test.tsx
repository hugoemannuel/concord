import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { markGiftsSeen } from '../api/creditos'
import { usePresentesStore } from '../store/presentesStore'
import { creditsEntry } from './creditosFixtures'
import { PresenteRecebidoSheet } from './PresenteRecebidoSheet'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../api/creditos', () => ({ ...jest.requireActual('../api/creditos'), markGiftsSeen: jest.fn(async () => undefined) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

it('mostra quem enviou; "Ver meus pontos" marca como visto e abre os Pontos', async () => {
  const gift = creditsEntry({ id: 5, kind: 'transferencia_recebida', amount_cents: 1000, peer: { id: 'u2', username: 'bia', display_name: 'Bia' }, message: 'valeu' })
  usePresentesStore.setState({ gifts: [gift] })
  await render(<PresenteRecebidoSheet />)
  expect(screen.getByText('Você ganhou um presente!')).toBeOnTheScreen()
  expect(screen.getByText('Bia te enviou 10 pontos.')).toBeOnTheScreen()
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Ver meus pontos' })))
  expect(markGiftsSeen).toHaveBeenCalledWith([5])
  expect(mockPush).toHaveBeenCalledWith('/configuracoes/creditos')
  expect(screen.queryByText('Você ganhou um presente!')).toBeNull()
})
