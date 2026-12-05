import { realtime } from '../../../shared/api/realtime'
import { useToastStore } from '../../../shared/store/toastStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useUserAudioStore } from '../../call/store/userAudioStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useSoundboardStore } from '../store/soundboardStore'
import { clipPlayer } from './soundboardPlayer'
import { handleSoundboardEvent, startSoundboardSync, stopSoundboard, triggerSound } from './soundboardEvents'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn() } }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn(() => Promise.resolve('tok')) }))
jest.mock('./soundboardPlayer', () => ({ clipPlayer: { play: jest.fn(), stopAll: jest.fn(), setVolume: jest.fn() } }))

const played = (call_id = 'c1', userId = 'u2') => ({
  type: 'call:soundboard',
  payload: { call_id, sound: { id: 's9', server_id: 'sv', name: 'Buzina', emoji: '📯', duration_ms: 1000 }, user: { id: userId, username: 'bia', display_name: 'Bia' } }
})

const flush = () => new Promise((r) => setImmediate(r))

beforeEach(() => {
  jest.useRealTimers()
  jest.clearAllMocks()
  useSoundboardStore.setState(useSoundboardStore.getInitialState())
  useCallSessionStore.setState({ phase: 'active', callId: 'c1', kind: 'channel' })
  useVoiceControlsStore.setState({ muted: false, deafened: false })
  useUserAudioStore.setState({ settings: {} })
  useToastStore.setState({ current: null })
})

describe('ao vivo', () => {
  it('mudar o volume da mesa ajusta o que já toca; ensurdecer para os sons', () => {
    const off = startSoundboardSync()
    useSoundboardStore.getState().setVolume(0.3)
    expect(clipPlayer.setVolume).toHaveBeenCalledWith(0.3)
    useVoiceControlsStore.setState({ deafened: true })
    expect(clipPlayer.stopAll).toHaveBeenCalledTimes(1)
    useVoiceControlsStore.setState({ muted: true })
    expect(clipPlayer.stopAll).toHaveBeenCalledTimes(1)
    off()
    useSoundboardStore.getState().setVolume(0.5)
    expect(clipPlayer.setVolume).toHaveBeenCalledTimes(1)
  })
})

describe('ouvir', () => {
  it('som da minha chamada: selo e toca o arquivo com o token de mídia', async () => {
    handleSoundboardEvent(played())
    expect(useSoundboardStore.getState().plays.u2?.emoji).toBe('📯')
    await flush()
    expect(clipPlayer.play).toHaveBeenCalledWith(expect.stringContaining('/soundboard/s9/file?token=tok'), 0.8, expect.any(Function), 1000 + 350 + 5000)
  })

  it('o selo some depois da duração do som', () => {
    jest.useFakeTimers()
    handleSoundboardEvent(played())
    jest.advanceTimersByTime(1349)
    expect(useSoundboardStore.getState().plays.u2).toBeDefined()
    jest.advanceTimersByTime(2)
    expect(useSoundboardStore.getState().plays.u2).toBeUndefined()
  })

  it('outra chamada: nada', async () => {
    handleSoundboardEvent(played('outra'))
    await flush()
    expect(useSoundboardStore.getState().plays).toEqual({})
    expect(clipPlayer.play).not.toHaveBeenCalled()
  })

  it('ensurdecido ou com a pessoa silenciada: mostra o selo, mas não toca', async () => {
    useVoiceControlsStore.setState({ deafened: true })
    handleSoundboardEvent(played())
    useVoiceControlsStore.setState({ deafened: false })
    useUserAudioStore.getState().toggleMuted('u3')
    handleSoundboardEvent(played('c1', 'u3'))
    await flush()
    expect(useSoundboardStore.getState().plays.u2).toBeDefined()
    expect(clipPlayer.play).not.toHaveBeenCalled()
  })

  it('soundboard:deleted atualiza a lista', () => {
    useSoundboardStore.setState({ groups: [{ server_id: 'sv', server_name: 'S', sounds: [{ id: 'a', server_id: 'sv', name: 'a', duration_ms: 1 }] }] })
    handleSoundboardEvent({ type: 'soundboard:deleted', payload: { server_id: 'sv', sound_id: 'a' } })
    expect(useSoundboardStore.getState().groups[0].sounds).toEqual([])
  })

  it('sair da chamada para os sons e tira os selos', () => {
    handleSoundboardEvent(played())
    stopSoundboard()
    expect(clipPlayer.stopAll).toHaveBeenCalled()
    expect(useSoundboardStore.getState().plays).toEqual({})
  })
})

describe('tocar', () => {
  it('em chamada de canal envia o evento', () => {
    triggerSound('s9')
    expect(realtime.sendEvent).toHaveBeenCalledWith('call:soundboard', { call_id: 'c1', sound_id: 's9' })
  })

  it('no mudo avisa e não envia', () => {
    useVoiceControlsStore.setState({ muted: true })
    triggerSound('s9')
    expect(realtime.sendEvent).not.toHaveBeenCalled()
    expect(useToastStore.getState().current?.text).toBe('Desative o mudo para tocar áudios na chamada.')
  })

  it('fora de chamada de canal não envia', () => {
    useCallSessionStore.setState({ kind: 'dm' })
    triggerSound('s9')
    expect(realtime.sendEvent).not.toHaveBeenCalled()
  })
})
