import { describe, expect, it } from 'vitest'
import type { NativeLiveEncoder } from '../../../../../shared/nativeLive'
import {
  CHROMIUM_PROFILE,
  NATIVE_PROFILE,
  nativeProfile,
  softwareProfile,
  sourceLimit,
  type ScreenProfile
} from './screenProfile'
import { captureSize, qualityFor, screenEncoding } from './screenShareQuality'

const UHD = { width: 3840, height: 2160 }
const encoder = (
  maxWidth: number,
  maxHeight: number,
  hardware = true,
  maxFps = 60
): NativeLiveEncoder => ({ codec: 'h264', hardware, maxWidth, maxHeight, maxFps })
/** Só o processador, até este tamanho e fps. */
const cpu = (height: 720 | 1080, maxFps: 30 | 60): NativeLiveEncoder =>
  encoder((height * 16) / 9, height, false, maxFps)

describe('motor nativo', () => {
  const mbps = (source: MediaTrackSettings, frameRate: 30 | 60): number =>
    screenEncoding({ resolution: 'source', frameRate }, source, NATIVE_PROFILE).maxBitrate / 1e6

  it('Fonte vai até 4K; monitor maior cabe em 4K sem mudar a proporção', () => {
    expect(captureSize('source', UHD, NATIVE_PROFILE)).toEqual(UHD)
    expect(captureSize('source', { width: 7680, height: 4320 }, NATIVE_PROFILE)).toEqual(UHD)
    expect(captureSize('source', { width: 5120, height: 1440 }, NATIVE_PROFILE)).toEqual({
      width: 3840,
      height: 1080
    })
    expect(captureSize('source', UHD, CHROMIUM_PROFILE)).toEqual({ width: 2560, height: 1440 })
  })

  it('o bitrate da Fonte é o do preset do mesmo tamanho', () => {
    const { presets } = NATIVE_PROFILE
    for (const fps of [30, 60] as const) {
      expect(mbps(UHD, fps)).toBe(presets.source.bitrate[fps] / 1e6)
      expect(mbps({ width: 1920, height: 1080 }, fps)).toBe(presets['1080p'].bitrate[fps] / 1e6)
      const qhd = mbps({ width: 2560, height: 1440 }, fps)
      expect(qhd).toBeCloseTo(presets['1440p'].bitrate[fps] / 1e6, 0)
    }
  })

  it('entre dois presets cresce com os pixels, sem passar do de cima', () => {
    const ultrawide = mbps({ width: 3440, height: 1440 }, 60)
    expect(ultrawide).toBeGreaterThan(14)
    expect(ultrawide).toBeLessThan(25)
    // Fonte pequena (janela) não fica abaixo do 1080p.
    expect(mbps({ width: 800, height: 600 }, 60)).toBe(mbps({ width: 1920, height: 1080 }, 60))
  })
})

describe('nativeProfile', () => {
  it('codificador que chega a 4K: tudo', () => {
    expect(nativeProfile([encoder(4096, 4096), encoder(1920, 1080, false)])).toBe(NATIVE_PROFILE)
  })

  it('codificador menor: a Fonte para no que ele aceita, e 1440p some', () => {
    const profile = nativeProfile([encoder(1920, 1088)])
    expect(profile.resolutions).toEqual(['720p', '1080p', 'source'])
    expect(captureSize('source', UHD, profile)).toEqual({ width: 1920, height: 1080 })
    expect(nativeProfile([encoder(2560, 1440)]).resolutions).toContain('1440p')
  })

  // Regressão: a tela oferecia 1080p 60 e a live saía em 1080p30, ou em 720p30 com poucos núcleos.
  it('só no processador: oferece o que ele acompanha, e começa por aí', () => {
    const strong = nativeProfile([cpu(1080, 30)])
    expect(strong.resolutions).toEqual(['720p', '1080p', 'source'])
    expect(strong.fast).toEqual(['720p'])
    expect(strong.initial).toEqual({ resolution: '1080p', frameRate: 30 })
    const best = nativeProfile([cpu(1080, 60)])
    expect(best.fast).toEqual(['720p', '1080p', 'source'])
    expect(best.initial).toEqual(strong.initial)
    const weak = nativeProfile([cpu(720, 30)])
    expect(weak.resolutions).toEqual(['720p', 'source'])
    expect(weak.fast).toEqual([])
    expect(weak.initial).toEqual({ resolution: '720p', frameRate: 30 })
    expect(nativeProfile([cpu(720, 60)])).toMatchObject({
      fast: ['720p', 'source'],
      initial: weak.initial
    })
    expect(nativeProfile([encoder(1920, 1088)])).toMatchObject({
      initial: NATIVE_PROFILE.initial,
      fast: ['720p', '1080p', 'source']
    })
  })

  // Regressão: a banda pedida passava do teto do processador, e o controlador lia isso como
  // internet ruim ("Qualidade reduzida pela sua conexão", descendo e subindo sem parar).
  it('só no processador: não pede mais banda do que ele usa', () => {
    for (const profile of [
      nativeProfile([cpu(720, 60)]),
      nativeProfile([cpu(1080, 60)]),
      softwareProfile(NATIVE_PROFILE)
    ])
      for (const resolution of profile.resolutions)
        for (const frameRate of [30, 60] as const) {
          const { maxBitrate } = screenEncoding({ resolution, frameRate }, UHD, profile)
          expect(maxBitrate).toBeLessThanOrEqual(8_000_000)
        }
    expect(captureSize('source', UHD, softwareProfile(NATIVE_PROFILE)).height).toBe(1080)
  })

  // Regressão: com poucos núcleos, a Fonte saía em 720p com a banda de uma live em 1080p.
  it('a Fonte limitada pede a banda do tamanho em que ela sai', () => {
    const mbps = (profile: ScreenProfile, frameRate: 30 | 60): number =>
      screenEncoding({ resolution: 'source', frameRate }, UHD, profile).maxBitrate / 1e6
    expect(mbps(nativeProfile([cpu(720, 60)]), 30)).toBe(3)
    expect(mbps(nativeProfile([cpu(720, 60)]), 60)).toBe(4.5)
    expect(mbps(nativeProfile([cpu(1080, 60)]), 60)).toBe(8)
    expect(mbps(nativeProfile([encoder(2560, 1440)]), 60)).toBe(14)
  })

  it('uma escolha que o motor não faz vira a mais próxima que ele faz', () => {
    const strong = nativeProfile([cpu(1080, 30)])
    const best = { resolution: '1440p', frameRate: 60 } as const
    expect(qualityFor(best, strong)).toEqual({ resolution: 'source', frameRate: 30 })
    expect(qualityFor({ ...best, resolution: '720p' }, strong).frameRate).toBe(60)
    expect(qualityFor(best, NATIVE_PROFILE)).toEqual(best)
    expect(qualityFor(best, CHROMIUM_PROFILE)).toEqual({ resolution: 'source', frameRate: 60 })
  })

  it('a legenda diz até onde vai a Fonte', () => {
    expect(sourceLimit(NATIVE_PROFILE)).toBe('4K')
    expect(sourceLimit(CHROMIUM_PROFILE)).toBe('1440p')
    expect(sourceLimit(nativeProfile([encoder(1920, 1080)]))).toBe('1080p')
  })

  it('helper que não diz os codificadores (Linux): como a live do Chromium', () => {
    expect(nativeProfile([])).toBe(CHROMIUM_PROFILE)
  })
})
