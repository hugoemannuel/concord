import { useMusicGainStore } from '../../music/store/musicGainStore'
import { useOutputVolumeStore } from '../../voice/store/outputVolumeStore'
import { useLiveSoloStore } from '../store/liveSoloStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { remoteVolumes, streamAudioKey } from './userVolume'
import { bindVolumes } from './volumeSync'

let off: () => void
const setVolumes = jest.fn()
const last = () => setVolumes.mock.calls.at(-1)?.[0]

beforeEach(() => {
  jest.useFakeTimers()
  setVolumes.mockClear()
  useUserAudioStore.getState().reset()
  useScreenShareStore.getState().reset()
  off = bindVolumes({ setVolumes })
})
afterEach(() => {
  off()
  jest.useRealTimers()
})

describe('bindVolumes', () => {
  it('a voz e a transmissão da mesma pessoa têm volumes separados, até 200%', () => {
    useUserAudioStore.getState().setVolume('u1', 2)
    useUserAudioStore.getState().setVolume(streamAudioKey('u1'), 0.3)
    expect(last()).toMatchObject({ voice: { u1: 2 }, stream: { u1: 0.3 } })
    useUserAudioStore.getState().toggleMuted(streamAudioKey('u1'))
    expect(last()).toMatchObject({ voice: { u1: 2 }, stream: { u1: 0 } })
  })

  it('o volume de saída vale para todo mundo, na hora', () => {
    useOutputVolumeStore.setState({ volume: 0.5 })
    expect(last()).toMatchObject({ master: 0.5 })
    useOutputVolumeStore.setState({ volume: 1 })
  })

  it('a música do Maestro baixa sem mexer no volume das pessoas', () => {
    useMusicGainStore.setState({ gain: 0.35 })
    expect(last()).toMatchObject({ master: 1, music: 0.35, voice: {} })
    useMusicGainStore.setState({ gain: 1 })
    expect(last().music).toBe(1)
  })

  it('ouvir só uma live cala as outras, até a que abrir depois; ao parar de assistir, voltam', () => {
    useScreenShareStore.getState().setSharers(['u1', 'u2'])
    useScreenShareStore.getState().setWatching(['u1', 'u2'])
    useLiveSoloStore.getState().toggle('u1')
    expect(last().stream).toEqual({ u2: 0 })
    useScreenShareStore.getState().setSharers(['u1', 'u2', 'u3'])
    expect(last().stream).toEqual({ u2: 0, u3: 0 })
    useScreenShareStore.getState().setWatching(['u2'])
    expect(useLiveSoloStore.getState().soloId).toBeNull()
    expect(last().stream).toEqual({})
  })
})

it('remoteVolumes: sem nada escolhido, tudo em 100%', () => {
  expect(remoteVolumes({ settings: {}, master: 1, music: 1, sharers: ['u1'], soloId: null })).toEqual({ master: 1, music: 1, voice: {}, stream: {} })
})
