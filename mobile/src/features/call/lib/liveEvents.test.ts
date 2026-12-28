import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { resetCallStores } from './callController.fakes'
import { handleCallEvent } from './callEvents'
import { playProfileClip } from './profileClipPlayer'
import { playSound } from './sounds/soundPlayer'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn(), stopSound: jest.fn() }))
jest.mock('./profileClipPlayer', () => ({ playProfileClip: jest.fn().mockResolvedValue(true) }))

const user = (id: string) => ({ id, username: id, display_name: id })
const watchers = (sharer: string, ...ids: string[]) =>
  handleCallEvent({ type: 'call:screen_watchers', payload: { call_id: 'c1', sharer_id: sharer, watchers: ids.map(user) } } as never, 'me')
let now = 1_000_000

beforeEach(() => {
  resetCallStores()
  jest.clearAllMocks()
  now += 60_000
  jest.spyOn(Date, 'now').mockImplementation(() => now)
  useVoiceControlsStore.setState({ muted: false, deafened: false })
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
})
afterEach(() => jest.restoreAllMocks())

describe('som de quem abre e encerra a transmissão', () => {
  const screen = (id: string, active: boolean, over: object = {}) =>
    handleCallEvent({ type: 'call:screen', payload: { call_id: 'c1', user: { ...user(id), ...over }, active } } as never, 'me')

  it('outra pessoa abriu e encerrou: um som para cada, sem repetir; a minha não toca por aqui', () => {
    screen('me', true)
    expect(playSound).not.toHaveBeenCalled()
    screen('u1', true)
    screen('u1', true)
    screen('u1', false)
    expect((playSound as jest.Mock).mock.calls).toEqual([['liveStart'], ['liveEnd']])
  })

  it('toca o som que a pessoa escolheu, mesmo ela já estando na chamada quando entrei', () => {
    const url = '/api/live-sounds/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
    useParticipantsStore.getState().replace([user('u1')], {})
    screen('u1', true, { live_sound_url: url })
    expect(playProfileClip).toHaveBeenCalledWith(expect.stringContaining(url), expect.any(Number))
    expect(playSound).not.toHaveBeenCalled()
  })

  it('ensurdecido, ou já ao vivo quando entrei: nada', () => {
    useVoiceControlsStore.setState({ deafened: true })
    screen('u1', true)
    screen('u1', false)
    expect(playSound).not.toHaveBeenCalled()
  })
})

describe('som de quem começa a assistir', () => {
  it('toca na minha transmissão e na que eu assisto, sem repetir para quem já estava nem para mim', () => {
    useScreenShareStore.setState({ sharing: true, watching: ['u5'] })
    watchers('me', 'u1')
    watchers('me', 'u1')
    now += 5_000
    watchers('u5', 'me')
    expect(playSound).toHaveBeenCalledTimes(1)
    watchers('u5', 'me', 'u2')
    expect((playSound as jest.Mock).mock.calls).toEqual([['liveJoin'], ['liveJoin']])
  })

  it('pessoas entrando juntas viram um toque só', () => {
    useScreenShareStore.setState({ sharing: true })
    watchers('me', 'u1')
    now += 300
    watchers('me', 'u1', 'u2')
    expect(playSound).toHaveBeenCalledTimes(1)
  })

  it('transmissão que não está aberta para mim, ou ensurdecido: sem som', () => {
    watchers('u9', 'u1')
    useScreenShareStore.setState({ sharing: true })
    useVoiceControlsStore.setState({ deafened: true })
    watchers('me', 'u1')
    expect(playSound).not.toHaveBeenCalled()
  })
})
