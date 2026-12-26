import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NATIVE_LIVE_UNAVAILABLE,
  type NativeLiveAvailability
} from '../../../../../shared/nativeLive'

const LATE: NativeLiveAvailability = { ...NATIVE_LIVE_UNAVAILABLE, late: true }
const READY: NativeLiveAvailability = { ...NATIVE_LIVE_UNAVAILABLE, available: true, auto: true }
const MINUTE = 60_000

const availability = vi.fn(async () => READY)
// Cada teste começa como um app que acabou de abrir.
const freshStore = async (): Promise<typeof import('./nativeLiveStore').useNativeLiveStore> => {
  vi.resetModules()
  return (await import('./nativeLiveStore')).useNativeLiveStore
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { api: { nativeLive: { availability } } })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('falhas do motor', () => {
  it('duas seguidas o deixam de fora por um tempo, e depois vale uma tentativa', async () => {
    const store = await freshStore()
    store.getState().noteFault()
    expect(store.getState().failed).toBe(false)
    store.getState().noteFault()
    expect(store.getState().failed).toBe(true)
    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    expect(store.getState().failed).toBe(false)
    // Continua ruim: uma falha basta para sair de novo.
    store.getState().noteFault()
    expect(store.getState().failed).toBe(true)
  })

  it('religar no seletor vale uma tentativa nova, e a pausa antiga não a desfaz', async () => {
    const store = await freshStore()
    store.getState().noteFault()
    store.getState().noteFault()
    store.getState().setPref(true)
    expect(store.getState().failed).toBe(false)
    store.getState().noteFault()
    expect(store.getState().failed).toBe(false)
  })
})

describe('pergunta à placa', () => {
  it('respondeu: não pergunta de novo', async () => {
    const store = await freshStore()
    expect(await store.getState().load()).toEqual(READY)
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(await store.getState().load()).toEqual(READY)
    expect(availability).toHaveBeenCalledTimes(1)
  })

  // Regressão: a placa lenta uma vez deixava o motor de fora até o app reabrir.
  it('não respondeu a tempo: tenta de novo sozinho, sem ninguém esperar por isso', async () => {
    availability.mockResolvedValueOnce(LATE)
    const store = await freshStore()
    expect(await store.getState().load()).toEqual(LATE)
    // Enquanto isso a live não espera: a resposta conhecida vem na hora.
    availability.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve(READY), 8000))
    )
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(availability).toHaveBeenCalledTimes(2)
    expect(await store.getState().load()).toEqual(LATE)
    await vi.advanceTimersByTimeAsync(8000)
    expect(store.getState().availability).toEqual(READY)
    expect(await store.getState().load()).toEqual(READY)
  })

  it('nunca responde: desiste depois de algumas vezes', async () => {
    availability.mockResolvedValue(LATE)
    const store = await freshStore()
    await store.getState().load()
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE)
    expect(availability).toHaveBeenCalledTimes(4)
    availability.mockResolvedValue(READY)
  })
})
