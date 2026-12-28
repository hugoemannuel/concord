import * as SecureStore from 'expo-secure-store'
import { useUserAudioStore } from './userAudioStore'

const store = () => useUserAudioStore.getState()

describe('userAudioStore', () => {
  beforeEach(() => store().reset())

  it('quem não foi ajustado fica em 100% e com som', () => {
    expect(store().get('u1')).toEqual({ volume: 1, muted: false })
  })

  it('abaixar e silenciar valem só para a pessoa escolhida', () => {
    store().setVolume('u1', 0.4)
    store().toggleMuted('u1')
    expect(store().get('u1')).toEqual({ volume: 0.4, muted: true })
    expect(store().get('u2')).toEqual({ volume: 1, muted: false })
    store().toggleMuted('u1')
    expect(store().get('u1').muted).toBe(false)
  })

  it('volume fora da faixa fica entre 0 e 200%', () => {
    store().setVolume('u1', 3)
    expect(store().get('u1').volume).toBe(2)
    store().setVolume('u1', -1)
    expect(store().get('u1').volume).toBe(0)
  })

  it('fica salvo no aparelho (só o que mudou, e só quando o controle para) e volta ao abrir o app', async () => {
    jest.useFakeTimers()
    const save = jest.spyOn(SecureStore, 'setItemAsync').mockResolvedValue(undefined)
    store().setVolume('u1', 1.2)
    store().setVolume('u1', 1.5)
    store().toggleMuted('u2')
    store().toggleMuted('u2')
    jest.advanceTimersByTime(500)
    expect(save).toHaveBeenCalledTimes(1)
    const saved = save.mock.calls[0]![1]
    expect(JSON.parse(saved)).toEqual({ u1: { volume: 1.5, muted: false } })
    store().reset()
    jest.spyOn(SecureStore, 'getItemAsync').mockResolvedValue(saved)
    await store().hydrate()
    expect(store().get('u1').volume).toBe(1.5)
    jest.useRealTimers()
  })

  it('salvo estragado não derruba o app', async () => {
    jest.spyOn(SecureStore, 'getItemAsync').mockResolvedValue('{"u1":{"volume":"alto"},"u2"')
    await store().hydrate()
    expect(store().settings).toEqual({})
  })
})
