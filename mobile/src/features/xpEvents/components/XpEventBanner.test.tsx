import { act, cleanup, render, screen } from '@testing-library/react-native'
import { fetchActiveXpEvent } from '../api/xpEvents'
import { useXpEventStore } from '../store/xpEventStore'
import { XpEventBanner } from './XpEventBanner'

jest.mock('../api/xpEvents', () => ({ fetchActiveXpEvent: jest.fn(() => Promise.resolve(null)) }))
let mockOpen: (() => void) | null = null
let mockWs: ((e: { type: string; payload: unknown }) => void) | null = null
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeOpen: (l: () => void) => ((mockOpen = l), () => {}) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: typeof mockWs) => ((mockWs = l), () => {}) }))

const event = { id: 1, kind: 'surpresa' as const, percent: 250, starts_at: '2026-10-08T22:00:00Z', ends_at: '2026-10-08T22:30:00Z' }

describe('XpEventBanner', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    useXpEventStore.setState({ active: null })
  })
  // Desmonta antes de voltar aos timers reais: o relógio compartilhado do useNow para com o último assinante.
  afterEach(async () => {
    await cleanup()
    jest.useRealTimers()
  })

  it('sem evento, nada; ao abrir a conexão busca o evento valendo', async () => {
    await render(<XpEventBanner />)
    expect(screen.queryByLabelText(/Evento de XP/)).toBeNull()
    await act(async () => mockOpen?.())
    expect(fetchActiveXpEvent).toHaveBeenCalled()
  })

  it('evento valendo: nome, multiplicador e o tempo que falta, andando', async () => {
    jest.setSystemTime(Date.parse('2026-10-08T22:29:55Z'))
    useXpEventStore.setState({ active: event })
    await render(<XpEventBanner />)
    expect(screen.getByText('Evento Surpresa')).toBeOnTheScreen()
    expect(screen.getByText('2,5x XP')).toBeOnTheScreen()
    expect(screen.getByText('00:05')).toBeOnTheScreen()
    expect(screen.getByLabelText('Evento de XP ativo: Evento Surpresa, 2,5x XP, termina em 00:05')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(2000))
    expect(screen.getByText('00:03')).toBeOnTheScreen()
  })

  it('acabou o tempo: a faixa some sozinha, mesmo sem o aviso de fim', async () => {
    jest.setSystemTime(Date.parse('2026-10-08T22:29:59Z'))
    useXpEventStore.setState({ active: event })
    await render(<XpEventBanner />)
    expect(screen.getByText('Evento Surpresa')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(2000))
    expect(screen.queryByText('Evento Surpresa')).toBeNull()
  })

  it('o aviso ao vivo de início faz a faixa aparecer', async () => {
    jest.setSystemTime(Date.parse('2026-10-08T22:10:00Z'))
    await render(<XpEventBanner />)
    await act(async () => mockWs?.({ type: 'xp:event', payload: { active: event } }))
    expect(screen.getByText('Evento Surpresa')).toBeOnTheScreen()
  })
})
