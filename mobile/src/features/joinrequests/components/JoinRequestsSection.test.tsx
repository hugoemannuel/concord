import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fetchRequestHistory } from '../../conduta/api/conduta'
import { useJoinRequestsStore } from '../store/joinRequestsStore'
import { JoinRequestsSection } from './JoinRequestsSection'

const mockAccept = jest.fn()
const mockRefuse = jest.fn()
jest.mock('../api/joinRequests', () => ({}))
jest.mock('../../conduta/api/conduta', () => ({ fetchRequestHistory: jest.fn() }))
jest.mock('../../conduta/hooks/useProofUrl', () => ({ useProofUrl: () => ({ status: 'loading' }) }))
jest.mock('../lib/joinRequestDecisions', () => ({
  ...jest.requireActual('../lib/joinRequestDecisions'),
  acceptRequest: (...a: unknown[]) => mockAccept(...a),
  refuseRequest: (...a: unknown[]) => mockRefuse(...a)
}))

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: new Date(Date.now() - 3 * 3600_000).toISOString() }
const mockLoad = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  mockAccept.mockResolvedValue(undefined)
  mockRefuse.mockResolvedValue(undefined)
})

const seed = (pending: Record<string, typeof bia[]>, load = mockLoad.mockResolvedValue(undefined)) =>
  useJoinRequestsStore.setState({ pending, load })

describe('JoinRequestsSection (app)', () => {
  it('lista quem pediu, com Aceitar e Recusar', async () => {
    seed({ s1: [bia] })
    await render(<JoinRequestsSection serverId="s1" />)
    expect(mockLoad).toHaveBeenCalledWith('s1')
    expect(screen.getByText('Bia')).toBeOnTheScreen()
    expect(screen.getByText('@bia · pediu há 3 h')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Aceitar Bia' }))
    expect(mockAccept).toHaveBeenCalledWith('s1', bia)
    await fireEvent.press(screen.getByRole('button', { name: 'Recusar Bia' }))
    expect(mockRefuse).toHaveBeenCalledWith('s1', bia)
  })

  it('quem tem registro de má conduta mostra o histórico, com o motivo e as provas, sem precisar abrir', async () => {
    jest.mocked(fetchRequestHistory).mockResolvedValue([{ id: 'c1', action: 'ban', reason: 'Mandou spam', created_at: '2026-12-14T15:00:00Z', server_id: 's9', server_name: 'Turma do Fundão', proof_ids: ['p1'] }])
    seed({ s1: [{ ...bia, conduct_records: 2 } as typeof bia] })
    await render(<JoinRequestsSection serverId="s1" />)
    expect(screen.getByText('Tem 2 registros de má conduta.')).toBeOnTheScreen()
    expect(await screen.findByText('Mandou spam')).toBeOnTheScreen()
    expect(fetchRequestHistory).toHaveBeenCalledWith('s1', 'r1')
    expect(screen.getByText(/Banimento em Turma do Fundão · 14\/12\/2026/)).toBeOnTheScreen()
    expect(screen.getByLabelText('Prova 1: carregando')).toBeOnTheScreen()
    expect(screen.getByText('Mostrando os 1 mais recentes.')).toBeOnTheScreen()
  })

  it('vazio', async () => {
    seed({ s1: [] })
    await render(<JoinRequestsSection serverId="s1" />)
    expect(screen.getByText('Nenhum pedido de entrada no momento.')).toBeOnTheScreen()
  })

  it('carregando e erro com "Tentar de novo"', async () => {
    seed({}, mockLoad.mockRejectedValueOnce(new Error('caiu')).mockResolvedValue(undefined))
    await render(<JoinRequestsSection serverId="s1" />)
    expect(await screen.findByText('Não foi possível carregar os pedidos de entrada.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(mockLoad).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Carregando pedidos de entrada')).toBeOnTheScreen()
    await act(async () => useJoinRequestsStore.setState({ pending: { s1: [bia] } }))
    expect(screen.getByText('Bia')).toBeOnTheScreen()
  })
})
