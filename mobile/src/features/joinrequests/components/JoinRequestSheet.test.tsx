import { fireEvent, render, screen } from '@testing-library/react-native'
import { JoinRequestSheet } from './JoinRequestSheet'
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const mockFetch = jest.fn()
const mockSend = jest.fn()
const mockCancel = jest.fn()
jest.mock('../api/joinRequests', () => ({
  fetchJoinStatus: (...a: unknown[]) => mockFetch(...a),
  sendJoinRequest: (...a: unknown[]) => mockSend(...a),
  cancelJoinRequest: (...a: unknown[]) => mockCancel(...a)
}))

const entry = { position: 4, server_id: 's4', name: 'Clube dos Jogos', icon_url: null, hidden: false, is_member: false, member_count: 214, level: 12, xp: 1 }

beforeEach(() => jest.clearAllMocks())

describe('JoinRequestSheet (app)', () => {
  it('pode pedir: mostra o servidor e o botão; pedir vira "Pedido enviado"', async () => {
    mockFetch.mockResolvedValue({ state: 'none' })
    mockSend.mockResolvedValue({ state: 'pending' })
    await render(<JoinRequestSheet entry={entry} onClose={jest.fn()} />)
    expect(screen.getByText('4º no rank · Nível 12 · 214 membros')).toBeOnTheScreen()
    await fireEvent.press(await screen.findByRole('button', { name: 'Pedir para entrar' }))
    expect(mockSend).toHaveBeenCalledWith('s4')
    expect(await screen.findByText('Pedido enviado')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toBeOnTheScreen()
  })

  it('pendente: cancelar volta a "Pedir para entrar"', async () => {
    mockFetch.mockResolvedValue({ state: 'pending' })
    mockCancel.mockResolvedValue(undefined)
    await render(<JoinRequestSheet entry={entry} onClose={jest.fn()} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar pedido' }))
    expect(await screen.findByRole('button', { name: 'Pedir para entrar' })).toBeOnTheScreen()
  })

  it('recusado: só o texto, sem botão', async () => {
    mockFetch.mockResolvedValue({ state: 'declined', retry_at: new Date(Date.now() + 3 * 3600_000 - 60_000).toISOString() })
    await render(<JoinRequestSheet entry={entry} onClose={jest.fn()} />)
    expect(await screen.findByText('Pedido recusado. Você pode pedir de novo em 3 h.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Pedir para entrar' })).toBeNull()
  })
})
