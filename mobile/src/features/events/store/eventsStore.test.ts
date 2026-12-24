import { fetchEvents, sendRsvp } from '../api/events'
import { useEventsStore } from './eventsStore'

jest.mock('../api/events', () => ({ fetchEvents: jest.fn(), sendRsvp: jest.fn() }))

const ev = (id: string, next: string, extra = {}) => ({
  id,
  server_id: 's1',
  title: id,
  description: '',
  banner_id: null,
  starts_at: next,
  next_start_at: next,
  duration_minutes: 60,
  game_name: null,
  voice_channel_id: null,
  recurrence: 'none' as const,
  going_count: 1,
  my_rsvp: null,
  text_channel_id: null,
  recurrence_until: null,
  recurrence_count: null,
  reminder_offsets: [10, 5],
  created_by: null,
  ...extra
})

beforeEach(() => {
  jest.clearAllMocks()
  useEventsStore.setState({ byServer: {} })
})

describe('eventsStore', () => {
  it('carrega a lista do servidor', async () => {
    jest.mocked(fetchEvents).mockResolvedValue([ev('a', '2026-12-10T20:00:00Z')])
    await useEventsStore.getState().load('s1')
    expect(useEventsStore.getState().byServer.s1).toHaveLength(1)
  })

  it('responder é otimista e acerta a contagem; falha desfaz', async () => {
    useEventsStore.setState({ byServer: { s1: [ev('a', '2026-12-10T20:00:00Z')] } })
    jest.mocked(sendRsvp).mockResolvedValueOnce(undefined)
    await useEventsStore.getState().respond('s1', 'a', true)
    expect(useEventsStore.getState().byServer.s1[0]).toMatchObject({ my_rsvp: true, going_count: 2 })
    jest.mocked(sendRsvp).mockRejectedValueOnce(new Error('x'))
    await expect(useEventsStore.getState().respond('s1', 'a', null)).rejects.toThrow()
    expect(useEventsStore.getState().byServer.s1[0]).toMatchObject({ my_rsvp: true, going_count: 2 })
  })

  it('avisos: criado entra em ordem, apagado sai, contagem troca; servidor não carregado ignora', () => {
    useEventsStore.setState({ byServer: { s1: [ev('b', '2026-12-12T20:00:00Z')] } })
    const { applyWsEvent } = useEventsStore.getState()
    applyWsEvent({ type: 'event:create', payload: ev('a', '2026-12-10T20:00:00Z') })
    expect(useEventsStore.getState().byServer.s1.map((e) => e.id)).toEqual(['a', 'b'])
    applyWsEvent({ type: 'event:rsvp', payload: { server_id: 's1', event_id: 'b', going_count: 7 } })
    expect(useEventsStore.getState().byServer.s1[1].going_count).toBe(7)
    applyWsEvent({ type: 'event:delete', payload: { server_id: 's1', event_id: 'a' } })
    expect(useEventsStore.getState().byServer.s1.map((e) => e.id)).toEqual(['b'])
    applyWsEvent({ type: 'event:create', payload: { ...ev('z', '2026-12-10T20:00:00Z'), server_id: 's9' } })
    expect(useEventsStore.getState().byServer.s9).toBeUndefined()
  })

  it('evento editado relê o servidor (o aviso não traz a minha resposta)', () => {
    useEventsStore.setState({ byServer: { s1: [] } })
    jest.mocked(fetchEvents).mockResolvedValue([])
    useEventsStore.getState().applyWsEvent({ type: 'event:update', payload: { server_id: 's1' } })
    expect(fetchEvents).toHaveBeenCalledWith('s1')
  })
})
