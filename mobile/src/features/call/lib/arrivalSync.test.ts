import { useAuthStore } from '../../auth/store/authStore'
import { useRecentArrivalsStore } from '../store/recentArrivalsStore'
import { useVoiceListStore } from '../store/voiceListStore'
import { trackArrivals } from './arrivalSync'
import { isArrivalActive } from './recentArrivals'

let mockReconnect = (): void => {}
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (listener: () => void) => {
    mockReconnect = listener
    return () => {}
  }
}))

const list = () => useVoiceListStore.getState()
const state = (ids: string[]) => [{ call: { id: 'c1', type: 'channel' as const, channel_id: 'v1', initiator_id: 'a', status: 'active' as const }, participants: ids.map((user_id) => ({ user_id })) }]
const arrived = (id: string) => isArrivalActive(useRecentArrivalsStore.getState().arrivals, 'v1', id, Date.now())
let off = (): void => {}

beforeEach(() => {
  jest.useFakeTimers()
  useRecentArrivalsStore.getState().reset()
  useVoiceListStore.setState({ serverId: null, calls: {} })
  useAuthStore.setState({ user: { id: 'me' } as never })
  off = trackArrivals()
})
afterEach(() => {
  off()
  jest.useRealTimers()
})

describe('trackArrivals', () => {
  it('quem já estava não chegou; quem entra ganha o selo por 5 s; eu não', () => {
    list().open('s1')
    list().replace('s1', state(['ana']))
    expect(arrived('ana')).toBe(false)
    list().replace('s1', state(['ana', 'bia', 'me']))
    expect([arrived('bia'), arrived('me')]).toEqual([true, false])
    jest.advanceTimersByTime(5000)
    expect(useRecentArrivalsStore.getState().arrivals).toEqual({})
  })

  it('outro servidor ou volta da conexão: a próxima lista é só a base', () => {
    list().open('s1')
    list().replace('s1', state(['ana']))
    mockReconnect()
    list().replace('s1', state(['ana', 'bia']))
    list().open('s2')
    list().replace('s2', state(['caio']))
    expect(['ana', 'bia', 'caio'].map(arrived)).toEqual([false, false, false])
  })
})
