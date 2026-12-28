import * as SecureStore from 'expo-secure-store'
import { useOutputVolumeStore } from './outputVolumeStore'
import { usePushToTalkStore } from './pushToTalkStore'
import { useTalkButtonStore } from './talkButtonStore'

jest.mock('expo-secure-store')
const saved = (value: unknown) => jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(value))

beforeEach(() => {
  jest.useFakeTimers()
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue()
  usePushToTalkStore.setState({ mode: 'push', releaseMs: 200 })
  useTalkButtonStore.getState().close()
})
afterEach(() => jest.useRealTimers())

describe('volume de saída', () => {
  it('guarda no aparelho, volta ao abrir o app e fica entre 0 e 150%', async () => {
    useOutputVolumeStore.getState().setVolume(9)
    expect(useOutputVolumeStore.getState().volume).toBe(1.5)
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith('salinha-output-volume', '1.5')
    saved(0.4)
    await useOutputVolumeStore.getState().hydrate()
    expect(useOutputVolumeStore.getState().volume).toBe(0.4)
    saved('alto')
    await useOutputVolumeStore.getState().hydrate()
    expect(useOutputVolumeStore.getState().volume).toBe(1)
  })
})

describe('apertar para falar', () => {
  it('o modo fica salvo no aparelho', async () => {
    usePushToTalkStore.getState().set({ releaseMs: 500 })
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith('salinha-push-to-talk', JSON.stringify({ mode: 'push', releaseMs: 500 }))
    saved({ mode: 'voice', releaseMs: 0 })
    await usePushToTalkStore.getState().hydrate()
    expect(usePushToTalkStore.getState()).toMatchObject({ mode: 'voice', releaseMs: 0 })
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
