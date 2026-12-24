import { beforeEach, describe, expect, it, vi } from 'vitest'

const audio = vi.hoisted(() => ({
  context: null as unknown,
  call: { deafened: false, callId: null as string | null },
  volume: 100
}))
vi.mock('../../call/lib/sounds', () => ({ soundContext: () => audio.context }))
vi.mock('../../call/lib/segmentation', () => ({ dataUrlToBytes: () => new Uint8Array(4) }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: { getState: () => audio.call } }))
vi.mock('../../appsounds/store/appSoundsStore', () => ({
  useAppSoundsStore: { getState: () => ({ settings: { volume: audio.volume } }) }
}))

import { createFestaSom, festaVolume } from './festaSom'

/** Um AudioContext que anota o volume de cada som tocado. */
function fakeContext(): { played: number[]; faded: () => boolean; context: unknown } {
  const played: number[] = []
  let faded = false
  const node = (extra: object = {}): Record<string, unknown> => {
    const n: Record<string, unknown> = {
      connect: (to: unknown) => to,
      disconnect: () => {},
      ...extra
    }
    return n
  }
  const context = {
    currentTime: 0,
    destination: node(),
    createGain: () => node({ gain: { value: 1, setTargetAtTime: () => (faded = true) } }),
    createStereoPanner: () => node({ pan: { value: 0 } }),
    createBufferSource: () => {
      let level = 0
      return {
        playbackRate: { value: 1 },
        connect: (amp: { gain: { value: number } }) => ((level = amp.gain.value), amp),
        start: () => played.push(level)
      }
    },
    decodeAudioData: () => Promise.resolve({})
  }
  return { played, faded: () => faded, context }
}
const settle = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0))

beforeEach(() => {
  audio.call = { deafened: false, callId: null }
  audio.volume = 100
})

describe('o volume da festa', () => {
  it('é o dos sons do app: mais baixo em chamada, mudo para quem ensurdeceu', () => {
    expect(festaVolume({ deafened: false, callId: null }, 80)).toBeCloseTo(0.8)
    expect(festaVolume({ deafened: false, callId: 'c1' }, 80)).toBeLessThan(0.5)
    expect(festaVolume({ deafened: true, callId: null }, 80)).toBe(0)
  })
})

describe('os sons da festa', () => {
  it('toca a música e os estouros; dois quase juntos soam como um; fechar abaixa tudo', async () => {
    const fake = fakeContext()
    audio.context = fake.context
    const som = createFestaSom('ano_novo', () => 0.5)
    await vi.dynamicImportSettled()
    som.music()
    som.burst(0.2)
    som.burst(0.3)
    som.tick()
    await settle()
    expect(fake.played).toHaveLength(3)
    expect(Math.max(...fake.played)).toBe(0.5)
    som.stop()
    expect(fake.faded()).toBe(true)
    som.music()
    await settle()
    expect(fake.played).toHaveLength(3)
  })

  it('ensurdecido ou com os sons do app no zero, não toca nada', async () => {
    const fake = fakeContext()
    audio.context = fake.context
    audio.call.deafened = true
    const som = createFestaSom('natal')
    som.music()
    som.burst(0.5)
    await settle()
    expect(fake.played).toEqual([])
  })

  it('sem saída de áudio fica mudo e nada quebra', () => {
    audio.context = null
    const som = createFestaSom('natal')
    expect(() => {
      som.music()
      som.burst(0.5)
      som.tick()
      som.stop()
    }).not.toThrow()
  })
})
