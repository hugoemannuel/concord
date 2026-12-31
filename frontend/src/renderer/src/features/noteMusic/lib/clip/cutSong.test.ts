import { afterEach, describe, expect, it, vi } from 'vitest'
import { cutSong, decodeRate } from './cutSong'

/** Web Audio de mentira: 10 s de som em dois canais. */
function fakeAudio(opus: boolean | 'quebra'): { rates: number[] } {
  const rates: number[] = []
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      constructor(
        _channels: number,
        _length: number,
        private rate: number
      ) {
        rates.push(rate)
      }
      decodeAudioData = async (): Promise<unknown> => ({
        numberOfChannels: 2,
        getChannelData: () => new Float32Array(this.rate * 10).fill(0.5)
      })
    }
  )
  vi.stubGlobal('AudioData', class {
    timestamp: number
    constructor(init: { timestamp: number }) {
      this.timestamp = init.timestamp
    }
    close = (): void => {}
  })
  vi.stubGlobal('AudioEncoder', class {
    static isConfigSupported = async (): Promise<{ supported: boolean }> => {
      if (opus === 'quebra') throw new TypeError('config')
      return { supported: opus }
    }
    constructor(private init: { output: (chunk: unknown, meta?: unknown) => void }) {}
    configure = (): void => {}
    encode = (data: { timestamp: number }): void =>
      this.init.output({ byteLength: 2, timestamp: data.timestamp, copyTo: (to: Uint8Array) => to.set([7, 7]) })
    flush = async (): Promise<void> => {}
    close = (): void => {}
  })
  return { rates }
}

afterEach(() => vi.unstubAllGlobals())

const file = new ArrayBuffer(4)
const range = { startMs: 2_000, lengthMs: 5_000 }

describe('cutSong', () => {
  it('comprime em Opus quando o aparelho sabe', async () => {
    const { rates } = fakeAudio(true)
    const clip = await cutSong(file, range, 10_000)
    expect(clip).toMatchObject({ type: 'audio/webm', durationMs: 5_000 })
    expect(clip.data.length).toBeLessThan(2_000)
    expect(rates).toEqual([48_000])
  })

  it.each([false, 'quebra'] as const)('sem Opus (%s), WAV mono de 16 kHz que cabe em 1 MB', async (opus) => {
    const { rates } = fakeAudio(opus)
    const clip = await cutSong(file, range, 10_000)
    expect(clip).toMatchObject({ type: 'audio/wav', durationMs: 5_000 })
    expect(clip.data.length).toBe(44 + 5 * 16_000 * 2)
    expect(44 + 30 * 16_000 * 2).toBeLessThan(1024 * 1024)
    expect(rates).toEqual([16_000])
  })

  it('trecho depois do fim falha', async () => {
    fakeAudio(true)
    await expect(cutSong(file, { startMs: 60_000, lengthMs: 5_000 }, 10_000)).rejects.toThrow('vazio')
  })
})

it('música longa abre com metade das amostras', () => {
  expect(decodeRate(60_000)).toBe(48_000)
  expect(decodeRate(6 * 60_000)).toBe(24_000)
})
