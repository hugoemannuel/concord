import { useAuthStore } from '../../auth/store/authStore'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useRecentArrivalsStore } from '../store/recentArrivalsStore'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'
import { trackArrivals } from './arrivalSync'
import { isArrivalActive } from './recentArrivals'

let mockReconnect = (): void => {}
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (listener: () => void) => {
    mockReconnect = listener
    return () => {}
  }
}))

const list = () => useVoiceChannelsStore.getState()
const open = (serverId: string) => useSelectedServerStore.setState({ serverId })
const state = (ids: string[], server_id = 's1') => [{ call: { id: 'c1', type: 'channel' as const, channel_id: 'v1', server_id, initiator_id: 'a', status: 'active' as const }, participants: ids.map((user_id) => ({ user_id })) }]
const arrived = (id: string) => isArrivalActive(useRecentArrivalsStore.getState().arrivals, 'v1', id, Date.now())
let off = (): void => {}

beforeEach(() => {
  jest.useFakeTimers()
  useRecentArrivalsStore.getState().reset()
  list().reset()
  useAuthStore.setState({ user: { id: 'me' } as never })
  off = trackArrivals()
})
afterEach(() => {
  off()
  jest.useRealTimers()
})

describe('trackArrivals', () => {
  it('quem já estava não chegou; quem entra ganha o selo por 5 s; eu não', () => {
    open('s1')
    list().replace('s1', state(['ana']))
    expect(arrived('ana')).toBe(false)
    list().replace('s1', state(['ana', 'bia', 'me']))
    expect([arrived('bia'), arrived('me')]).toEqual([true, false])
    jest.advanceTimersByTime(5000)
    expect(useRecentArrivalsStore.getState().arrivals).toEqual({})
  })

  it('outro servidor ou volta da conexão: a próxima lista é só a base', () => {
    open('s1')
    list().replace('s1', state(['ana']))
    mockReconnect()
    list().replace('s1', state(['ana', 'bia']))
    open('s2')
    list().replace('s2', state(['caio'], 's2'))
    expect(['ana', 'bia', 'caio'].map(arrived)).toEqual([false, false, false])
  })

  it('a lista de outro servidor não vira base: quem já estava no meu não aparece como recém-chegado', () => {
    open('s1')
    list().replace('s2', [])
    list().replace('s1', state(['ana']))
    expect(arrived('ana')).toBe(false)
    mockReconnect()
    list().replace('s2', [])
    list().replace('s1', state(['ana', 'bia']))
    expect(arrived('bia')).toBe(false)
  })

  it('servidor sem ninguém na voz: o primeiro a entrar ganha o selo', () => {
    open('s1')
    list().replace('s1', [])
    list().handleWsEvent({ type: 'call:channel_joined', payload: { call: state([])[0]!.call, participant: { user_id: 'ana' } } })
    expect(arrived('ana')).toBe(true)
  })
})
