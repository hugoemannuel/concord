import * as SecureStore from 'expo-secure-store'
import type * as OutputVolume from './outputVolumeStore'
import { useOutputVolumeStore } from './outputVolumeStore'
import type * as PushToTalk from './pushToTalkStore'
import { usePushToTalkStore } from './pushToTalkStore'
import { useTalkButtonStore } from './talkButtonStore'

jest.mock('expo-secure-store')
/** O app aberto de novo com isto guardado no aparelho. */
function reopened<T>(value: unknown, load: () => T): T {
  let loaded!: T
  jest.isolateModules(() => {
    jest.mocked(jest.requireMock<typeof SecureStore>('expo-secure-store').getItem).mockReturnValue(JSON.stringify(value))
    loaded = load()
  })
  return loaded
}
const volume = (value: unknown) => reopened(value, () => require('./outputVolumeStore') as typeof OutputVolume).useOutputVolumeStore.getState().volume
const talkMode = (value: unknown) => reopened(value, () => require('./pushToTalkStore') as typeof PushToTalk).usePushToTalkStore.getState()

beforeEach(() => {
  jest.useFakeTimers()
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue()
  usePushToTalkStore.setState({ mode: 'push', releaseMs: 200 })
  useTalkButtonStore.getState().close()
})
afterEach(() => jest.useRealTimers())

describe('volume de saída', () => {
  it('guarda no aparelho, volta ao abrir o app e fica entre 0 e 150%', () => {
    useOutputVolumeStore.getState().setVolume(9)
    expect(useOutputVolumeStore.getState().volume).toBe(1.5)
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith('salinha-output-volume', '1.5')
    expect(volume(0.4)).toBe(0.4)
    expect(volume('alto')).toBe(1)
  })
})

describe('apertar para falar', () => {
  it('o modo fica salvo no aparelho', () => {
    usePushToTalkStore.getState().set({ releaseMs: 500 })
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith('salinha-push-to-talk', JSON.stringify({ mode: 'push', releaseMs: 500 }))
    expect(talkMode({ mode: 'voice', releaseMs: 0 })).toMatchObject({ mode: 'voice', releaseMs: 0 })
  })

  it('soltar fecha só depois do atraso; apertar de novo antes disso não corta', () => {
    const talk = useTalkButtonStore.getState()
    talk.press()
    talk.release()
    jest.advanceTimersByTime(150)
    expect(useTalkButtonStore.getState().open).toBe(true)
    talk.press()
    jest.advanceTimersByTime(1000)
    expect(useTalkButtonStore.getState().open).toBe(true)
    talk.release()
    jest.advanceTimersByTime(200)
    expect(useTalkButtonStore.getState().open).toBe(false)
  })
})
