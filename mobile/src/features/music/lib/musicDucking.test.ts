import { useAuthStore } from '../../auth/store/authStore'
import { useSpeakingStore } from '../../call/store/speakingStore'
import { useMusicGainStore } from '../store/musicGainStore'
import { useMusicPrefsStore } from '../store/musicPrefsStore'
import { useMusicStore } from '../store/musicStore'
import { DUCK_GAIN, trackDucking } from './musicDucking'

jest.mock('expo-secure-store')

const gain = () => useMusicGainStore.getState().gain
const speak = (...ids: string[]) => useSpeakingStore.getState().set(ids)
let off = (): void => {}

beforeEach(() => {
  jest.useFakeTimers()
  useSpeakingStore.getState().reset()
  useMusicPrefsStore.setState({ ducking: true })
  useMusicGainStore.setState({ gain: 1 })
  useMusicStore.setState({ state: { call_id: 'c1' } as never })
  useAuthStore.setState({ user: { id: 'me' } as never })
  off = trackDucking()
})
afterEach(() => {
  off()
  jest.useRealTimers()
})

describe('trackDucking', () => {
  it('baixa quando alguém fala e volta depois de um tempo de silêncio', () => {
    speak('u1')
    jest.advanceTimersByTime(300)
    expect(gain()).toBe(DUCK_GAIN)
    speak()
    jest.advanceTimersByTime(400)
    expect(gain()).toBe(DUCK_GAIN)
    jest.advanceTimersByTime(1500)
    expect(gain()).toBe(1)
    expect(jest.getTimerCount()).toBe(0)
  })

  it('eu falando e a própria música não contam', () => {
    speak('me', 'bot-music:v1')
    jest.advanceTimersByTime(500)
    expect(gain()).toBe(1)
  })

  it('desligado ou sem música, fica no volume normal (e volta se estava baixo)', () => {
    speak('u1')
    jest.advanceTimersByTime(300)
    useMusicPrefsStore.setState({ ducking: false })
    jest.advanceTimersByTime(1000)
    expect(gain()).toBe(1)
    useMusicPrefsStore.setState({ ducking: true })
    useMusicStore.setState({ state: null })
    speak('u1', 'u2')
    jest.advanceTimersByTime(1000)
    expect(gain()).toBe(1)
  })
})
