import { fireEvent, render, screen } from '@testing-library/react-native'
import { mockHardwareBack } from '../../../../tests/mocks/hardwareBack'
import { fetchActivities } from '../../activity/api/activities'
import { fetchEvents, fetchGoing, sendRsvp } from '../api/events'
import { useEventsStore } from '../store/eventsStore'
import { EventsButton } from './EventsButton'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn(() => Promise.resolve('tok')) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn(() => () => {}) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn(() => () => {}) }))
jest.mock('../../activity/api/activities', () => ({ fetchActivities: jest.fn(() => Promise.resolve({})) }))
jest.mock('../api/events', () => ({
  fetchEvents: jest.fn(),
  sendRsvp: jest.fn(() => Promise.resolve()),
  fetchGoing: jest.fn(() => Promise.resolve([])),
  eventBannerUrl: (id: string, t: string) => `https://x/${id}?token=${t}`
}))

const ev = (extra = {}) => ({
  id: 'e1',
  server_id: 's1',
  title: 'Noite do jogo',
  description: 'Traga pipoca',
  banner_id: null,
  starts_at: '2026-12-10T23:00:00Z',
  next_start_at: '2026-12-10T23:00:00Z',
  duration_minutes: 120,
  game_name: 'Valorant',
  voice_channel_id: null,
  recurrence: 'none' as const,
  going_count: 0,
  my_rsvp: null,
  text_channel_id: null,
  recurrence_until: null,
  recurrence_count: null,
  reminder_offsets: [10, 5],
  created_by: null,
  ...extra
})

async function openSheet(onJoinRoom?: (id: string) => void) {
  await render(<EventsButton serverId="s1" roomNameOf={() => 'evento'} onJoinRoom={onJoinRoom} />)
  await fireEvent.press(screen.getByRole('button', { name: 'Eventos do servidor' }))
}

beforeEach(() => {
  jest.clearAllMocks()
  useEventsStore.setState({ byServer: {} })
})

describe('Eventos do servidor', () => {
  it('lista e abre o detalhe; Vou marca e conta', async () => {
    jest.mocked(fetchEvents).mockResolvedValue([ev()])
    await openSheet()
    await fireEvent.press(await screen.findByRole('button', { name: 'Noite do jogo' }))
    expect(screen.getByText('Traga pipoca')).toBeOnTheScreen()
    expect(screen.getByText('Valorant')).toBeOnTheScreen()
    expect(screen.getByText('A sala abre na hora de começar; só entra quem confirmou presença.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Vou' }))
    expect(sendRsvp).toHaveBeenCalledWith('s1', 'e1', true)
    expect(screen.getByText('1 vai')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar à lista' }))
    expect(screen.getByRole('button', { name: 'Noite do jogo, você vai' })).toBeOnTheScreen()
  })

  it('no detalhe, o Voltar do Android volta à lista; na lista, fecha', async () => {
    const back = mockHardwareBack()
    jest.mocked(fetchEvents).mockResolvedValue([ev()])
    await openSheet()
    await fireEvent.press(await screen.findByRole('button', { name: 'Noite do jogo' }))
    await back()
    expect(screen.queryByText('Traga pipoca')).toBeNull()
    expect(screen.getByRole('button', { name: 'Noite do jogo' })).toBeOnTheScreen()
    await back()
    expect(screen.queryByRole('button', { name: 'Noite do jogo' })).toBeNull()
  })

  it('evento em andamento: quem está com o jogo aberto ganha o selo Jogando', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { kind: 'game', name: 'Valorant', started_at: 1 }, u2: { kind: 'game', name: 'Minecraft', started_at: 1 } })
    jest.mocked(fetchGoing).mockResolvedValue([
      { user_id: 'u1', username: 'ana', display_name: 'Ana' },
      { user_id: 'u2', username: 'bia', display_name: 'Bia' }
    ])
    jest.mocked(fetchEvents).mockResolvedValue([ev({ going_count: 2, next_start_at: new Date(Date.now() - 60_000).toISOString() })])
    await openSheet()
    await fireEvent.press(await screen.findByRole('button', { name: 'Noite do jogo' }))
    expect(await screen.findByText('Jogando')).toBeOnTheScreen()
    expect(screen.getAllByText('Jogando')).toHaveLength(1)
    expect(fetchActivities).toHaveBeenCalledWith(['u1', 'u2'])
  })

  it('antes de começar, ninguém aparece jogando', async () => {
    jest.mocked(fetchGoing).mockResolvedValue([{ user_id: 'u1', username: 'ana', display_name: 'Ana' }])
    jest.mocked(fetchEvents).mockResolvedValue([ev({ going_count: 1, next_start_at: new Date(Date.now() + 3_600_000).toISOString() })])
    await openSheet()
    await fireEvent.press(await screen.findByRole('button', { name: 'Noite do jogo' }))
    expect(await screen.findByText('Ana')).toBeOnTheScreen()
    expect(fetchActivities).not.toHaveBeenCalled()
  })

  it('sala aberta: mostra o nome e entra', async () => {
    jest.mocked(fetchEvents).mockResolvedValue([ev({ voice_channel_id: 'v1', my_rsvp: true, going_count: 1 })])
    jest.mocked(fetchGoing).mockResolvedValue([{ user_id: 'u1', username: 'ana', display_name: 'Ana' }])
    const onJoin = jest.fn()
    await openSheet(onJoin)
    await fireEvent.press(await screen.findByRole('button', { name: 'Noite do jogo, você vai' }))
    expect(screen.getByText('Sala aberta: #evento')).toBeOnTheScreen()
    expect(await screen.findByText('Ana')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na sala' }))
    expect(onJoin).toHaveBeenCalledWith('v1')
  })

  it('sala aberta sem ter dito Vou: não oferece entrar (a sala é só de quem confirmou)', async () => {
    jest.mocked(fetchEvents).mockResolvedValue([ev({ voice_channel_id: 'v1' })])
    await openSheet(jest.fn())
    await fireEvent.press(await screen.findByRole('button', { name: 'Noite do jogo' }))
    expect(screen.getByText('Sala aberta: #evento')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Entrar na sala' })).toBeNull()
  })

  it('sem eventos e com erro', async () => {
    jest.mocked(fetchEvents).mockResolvedValueOnce([])
    await openSheet()
    expect(await screen.findByText('Nenhum evento marcado')).toBeOnTheScreen()
  })

  it('erro ao carregar: tentar de novo', async () => {
    jest.mocked(fetchEvents).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([ev()])
    await openSheet()
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Noite do jogo' })).toBeOnTheScreen()
  })
})
