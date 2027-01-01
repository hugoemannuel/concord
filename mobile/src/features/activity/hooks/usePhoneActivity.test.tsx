import { act, renderHook } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { phoneActivityPort } from '../lib/phoneActivityNative'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'
import { usePhoneActivity } from './usePhoneActivity'

jest.mock('../../auth/lib/secureTokens')
jest.mock('../../../shared/lib/savedJson', () => ({ readSavedJson: () => null, writeSavedJson: jest.fn() }))
jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn() }, onRealtimeOpen: jest.fn(() => jest.fn()) }))
jest.mock('../lib/phoneActivityNative', () => ({ phoneActivityPort: jest.fn() }))
jest.mock('react-native/Libraries/AppState/AppState', () => {
  const listeners: ((s: string) => void)[] = []
  return {
    __esModule: true,
    default: {
      currentState: 'active',
      addEventListener: jest.fn((_: string, l: (s: string) => void) => (listeners.push(l), { remove: () => listeners.splice(listeners.indexOf(l), 1) })),
      emit: (s: string) => listeners.forEach((l) => l(s))
    }
  }
})

const USER = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' }
const song = { app: 'com.spotify.music', title: 'Wave', artist: 'Tom', album: '', playing: true, positionMs: 0, durationMs: 1000 }
const send = jest.mocked(realtime.sendEvent)
const types = (): string[] => send.mock.calls.splice(0).map(([type]) => type)
const appState = (state: string) => act(async () => (AppState as unknown as { emit: (s: string) => void }).emit(state))
const unwatch = jest.fn()

beforeEach(() => {
  send.mockClear()
  unwatch.mockClear()
  jest.mocked(phoneActivityPort).mockReturnValue({
    access: () => ({ games: true, music: true }),
    gameEvents: async () => [],
    nowPlaying: async () => [song],
    watchMusic: () => unwatch
  })
  useAuthStore.setState({ status: 'signedIn', user: USER })
  useCallSessionStore.setState(useCallSessionStore.getInitialState(), true)
  usePhoneActivityPrefsStore.setState(usePhoneActivityPrefsStore.getInitialState(), true)
})

async function mounted() {
  const view = await renderHook(() => usePhoneActivity())
  // O acesso do Android já está dado: falta responder ao convite.
  expect(types()).toEqual([])
  await act(async () => usePhoneActivityPrefsStore.getState().answer())
  return view
}

describe('atividade deste celular', () => {
  it('respondido o convite, aparece; sair para outro app sem chamada para tudo', async () => {
    await mounted()
    expect(types()).toEqual(['activity:set'])
    await appState('background')
    expect(types()).toEqual(['activity:clear'])
    expect(unwatch).toHaveBeenCalled()
  })

  it('em chamada continua com outro app na tela; acabou a chamada, para', async () => {
    await mounted()
    types()
    await act(async () => useCallSessionStore.setState({ phase: 'active' }))
    await appState('background')
    expect(types()).not.toContain('activity:clear')
    await act(async () => useCallSessionStore.setState({ phase: 'idle' }))
    expect(types()).toContain('activity:clear')
  })

  it('sair da conta limpa e desliga', async () => {
    await mounted()
    types()
    await act(async () => useAuthStore.setState({ status: 'signedOut', user: null }))
    expect(types()).toEqual(['activity:clear'])
    expect(usePhoneActivityPrefsStore.getState().prefs.music).toBe(false)
  })

  it('visitante da chamada não publica', async () => {
    useAuthStore.setState({ status: 'guest', user: USER })
    await mounted()
    expect(types()).toEqual([])
  })
})
