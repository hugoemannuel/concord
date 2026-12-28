import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useSoundboardStore } from '../../soundboard/store/soundboardStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { playLiveStart, playOwnSound, playPersonSound } from './personSounds'
import { playProfileClip } from './profileClipPlayer'
import { playSound } from './sounds/soundPlayer'

jest.mock('expo-secure-store')
jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn(), stopSound: jest.fn(), setSoundChooser: jest.fn() }))
jest.mock('./profileClipPlayer', () => ({ playProfileClip: jest.fn() }))

const ID = '0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const ana = { id: 'ana', entrance_sound_url: `/api/entrance-sounds/${ID}`, exit_sound_url: `/api/exit-sounds/${ID}`, live_sound_url: `/api/live-sounds/${ID}` }
const src = (dir: string) => expect.stringMatching(new RegExp(`/api/${dir}/${ID}$`))
const settle = () => new Promise((resolve) => setImmediate(resolve))
const settings = useAppSoundsStore.getState().settings

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(playProfileClip).mockResolvedValue(true)
  useVoiceControlsStore.setState({ deafened: false })
  useSoundboardStore.setState({ volume: 0.5 })
  useUserAudioStore.getState().reset()
  useAppSoundsStore.setState({ settings })
})

describe('sons do perfil na chamada', () => {
  it('alguém entra ou sai: toca o som dela no lugar do padrão', async () => {
    playPersonSound('entrance', ana)
    playPersonSound('exit', ana)
    await settle()
    expect(jest.mocked(playProfileClip).mock.calls).toEqual([
      [src('entrance-sounds'), 0.5],
      [src('exit-sounds'), 0.5]
    ])
    expect(playSound).not.toHaveBeenCalled()
  })

  it('sem som, silenciada por mim ou se falhar: o padrão', async () => {
    playPersonSound('entrance', { id: 'bia' })
    expect(playSound).toHaveBeenLastCalledWith('userJoin')
    useUserAudioStore.getState().toggleMuted('ana')
    playPersonSound('exit', ana)
    expect(playSound).toHaveBeenLastCalledWith('userLeave')
    expect(playProfileClip).not.toHaveBeenCalled()
    useUserAudioStore.getState().toggleMuted('ana')
    jest.mocked(playProfileClip).mockResolvedValue(false)
    playPersonSound('entrance', ana)
    await settle()
    expect(playSound).toHaveBeenLastCalledWith('userJoin')
  })

  it('live: o som de quem abriu, mas quem ouve manda se escolheu o próprio', async () => {
    playLiveStart(ana)
    await settle()
    expect(playProfileClip).toHaveBeenCalledWith(src('live-sounds'), 0.5)
    expect(playSound).not.toHaveBeenCalled()
    useAppSoundsStore.setState({ settings: { ...settings, events: { liveStart: 'none' } } as never })
    playLiveStart(ana)
    playLiveStart(undefined)
    expect(playProfileClip).toHaveBeenCalledTimes(1)
    expect(jest.mocked(playSound).mock.calls).toEqual([['liveStart'], ['liveStart']])
  })

  it('eu: o meu som no canal; na DM, o de sempre', async () => {
    useAuthStore.setState({ user: { ...ana, id: 'me' } as never })
    playOwnSound('entrance', 'channel')
    await settle()
    expect(playProfileClip).toHaveBeenCalledWith(src('entrance-sounds'), 0.5)
    playOwnSound('exit', 'dm')
    expect(playSound).toHaveBeenLastCalledWith('leave')
    expect(playProfileClip).toHaveBeenCalledTimes(1)
  })
})
