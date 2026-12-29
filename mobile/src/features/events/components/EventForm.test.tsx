import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { cancelEvent, createEvent, fetchEventAccess, fetchEvents, updateEvent, type ServerEvent } from '../api/events'
import { useEventAccessStore } from '../store/eventAccessStore'
import { useEventsStore } from '../store/eventsStore'
import { EventsSheet } from './EventsSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn(() => () => {}) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn(() => () => {}) }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk') }))
jest.mock('../api/events', () => ({
  fetchEvents: jest.fn(),
  fetchGoing: jest.fn().mockResolvedValue([]),
  fetchEventAccess: jest.fn(),
  createEvent: jest.fn(),
  updateEvent: jest.fn(),
  cancelEvent: jest.fn(),
  sendRsvp: jest.fn(),
  eventBannerUrl: () => 'x'
}))

const event = (over: Partial<ServerEvent> = {}): ServerEvent => ({
  id: 'e1',
  server_id: 's1',
  title: 'Noite do jogo',
  description: '',
  banner_id: null,
  starts_at: '2099-12-10T23:00:00Z',
  next_start_at: '2099-12-10T23:00:00Z',
  duration_minutes: 120,
  game_name: null,
  voice_channel_id: null,
  text_channel_id: null,
  recurrence: 'none',
  recurrence_until: null,
  recurrence_count: null,
  reminder_offsets: [10, 5],
  created_by: 'eu',
  going_count: 0,
  my_rsvp: null,
  ...over
})
const access = (value: boolean) => ({ create: value, edit: value, delete: value, configure: value, owner: value })

async function open(can: boolean, events: ServerEvent[] = [event()]) {
  jest.mocked(fetchEventAccess).mockResolvedValue(access(can))
  jest.mocked(fetchEvents).mockResolvedValue(events)
  await render(<EventsSheet serverId="s1" onClose={jest.fn()} roomNameOf={() => null} />)
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  useEventsStore.setState({ byServer: {} })
  useEventAccessStore.setState({ byServer: {} })
})

describe('criar e editar eventos', () => {
  it('sem permissão, só vê', async () => {
    await open(false)
    expect(screen.queryByRole('button', { name: 'Criar evento' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Noite do jogo' }))
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })

  it('cria: sem título avisa; com tudo certo manda e abre o evento', async () => {
    jest.mocked(createEvent).mockImplementation(async (_s, input) => event({ ...input, id: 'e2', game_name: input.game_name || null }))
    await open(true, [])
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar evento' }))
    await act(async () => {})
    expect(screen.getByText('Dê um título ao evento.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Campeonato')
    await fireEvent.changeText(screen.getByLabelText('Quando começa'), '24122099')
    await fireEvent.changeText(screen.getByLabelText('Hora'), '2030')
    await fireEvent.press(screen.getByRole('button', { name: 'Repetir: Não repete' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Toda semana' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Termina: Nunca' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Depois de algumas vezes' }))
    await fireEvent.changeText(screen.getByLabelText('Número de vezes'), '4')
    await fireEvent.press(screen.getByRole('checkbox', { name: '5 minutos antes' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar evento' }))
    await act(async () => {})
    expect(createEvent).toHaveBeenCalledWith('s1', expect.objectContaining({ title: 'Campeonato', starts_at: new Date(2099, 11, 24, 20, 30).toISOString(), recurrence: 'weekly', recurrence_count: 4, reminder_offsets: [10] }))
    expect(screen.getByRole('header', { name: 'Campeonato' })).toBeOnTheScreen()
  })

  it('data que não existe não passa', async () => {
    await open(true, [])
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }))
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Campeonato')
    await fireEvent.changeText(screen.getByLabelText('Quando começa'), '31022099')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar evento' }))
    await act(async () => {})
    expect(screen.getByText('Escolha a data e a hora de início.')).toBeOnTheScreen()
    expect(createEvent).not.toHaveBeenCalled()
  })

  it('edita o título e cancela com confirmação', async () => {
    jest.mocked(updateEvent).mockImplementation(async (_s, _id, input) => event({ title: input.title }))
    jest.mocked(cancelEvent).mockResolvedValue(undefined)
    await open(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Noite do jogo' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }))
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Noite nova')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar evento' }))
    await act(async () => {})
    expect(screen.getByRole('header', { name: 'Noite nova' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar evento' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar o evento' }))
    await act(async () => {})
    expect(cancelEvent).toHaveBeenCalledWith('s1', 'e1')
    expect(screen.getByText('Nenhum evento marcado')).toBeOnTheScreen()
  })
})
