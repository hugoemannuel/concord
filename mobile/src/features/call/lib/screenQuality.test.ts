import { DEFAULT_SCREEN_QUALITY, screenQualityFrom, tuneEncodings, tuneScreenTrack, type ScreenEncoding } from './screenQuality'

const layers = (): ScreenEncoding[] => [{ scaleResolutionDownBy: 2, maxBitrate: 1 }, { scaleResolutionDownBy: 1, maxBitrate: 5 }]

describe('screenQuality', () => {
  it('lê o que foi salvo e troca o que estiver estranho pelo padrão', () => {
    expect(screenQualityFrom({ resolution: '720p', frameRate: 15 })).toEqual({ resolution: '720p', frameRate: 15 })
    expect(screenQualityFrom({ resolution: '8k', frameRate: 240 })).toEqual(DEFAULT_SCREEN_QUALITY)
    expect(screenQualityFrom(null)).toEqual(DEFAULT_SCREEN_QUALITY)
  })

  it('720p numa tela de 1440: metade do lado, e a camada menor com metade da maior', () => {
    const encodings = layers()
    tuneEncodings(encodings, { resolution: '720p', frameRate: 15 }, 1440)
    expect(encodings).toEqual([
      { scaleResolutionDownBy: 4, maxFramerate: 15, maxBitrate: 450_000 },
      { scaleResolutionDownBy: 2, maxFramerate: 15, maxBitrate: 1_800_000 }
    ])
  })

  it('não aumenta a tela pequena, e a fonte manda o tamanho dela', () => {
    for (const quality of [DEFAULT_SCREEN_QUALITY, { resolution: 'source', frameRate: 30 } as const]) {
      const encodings = layers()
      tuneEncodings(encodings, quality, 720)
      expect(encodings.map((e) => e.scaleResolutionDownBy)).toEqual([2, 1])
    }
  })

  it('trocar de qualidade no ar não acumula a redução', async () => {
    const encodings = layers()
    const setParameters = jest.fn().mockResolvedValue(undefined)
    const track = { sender: { getParameters: () => ({ encodings }), setParameters }, mediaStreamTrack: { getSettings: () => ({ width: 1440, height: 3120 }) } }
    await tuneScreenTrack(track, { resolution: '720p', frameRate: 30 })
    await tuneScreenTrack(track, { resolution: 'source', frameRate: 30 })
    expect(setParameters).toHaveBeenCalledTimes(2)
    expect(encodings[1]!.scaleResolutionDownBy).toBe(1)
    await expect(tuneScreenTrack(undefined, DEFAULT_SCREEN_QUALITY)).resolves.toBeUndefined()
  })
})
