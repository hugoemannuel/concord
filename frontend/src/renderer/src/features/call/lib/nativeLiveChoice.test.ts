import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHROMIUM_PROFILE, NATIVE_PROFILE, type ScreenProfile } from './screenProfile'
import {
  hasLayers,
  loadNativeLivePref,
  nativeLiveWanted,
  nativeQuality,
  nativeStatsReport,
  saveNativeLivePref,
  screenEngine,
  type NativeLiveChoice,
  stampNativeStats
} from './nativeLiveChoice'

const LINUX = { available: true, picker: false, encoders: [] }
const NVIDIA = { ...LINUX, auto: true }
const AMD = { ...LINUX, auto: false }
const MISSING = { ...AMD, available: false }
const HARDWARE = {
  codec: 'h265' as const,
  hardware: true,
  maxWidth: 8192,
  maxHeight: 8192,
  maxFps: 60
}
const CPU = { codec: 'h264' as const, hardware: false, maxWidth: 3840, maxHeight: 2160, maxFps: 60 }
const WINDOWS = { available: true, auto: true, picker: true, encoders: [HARDWARE, CPU] }
const choice = (
  pref: boolean | null,
  availability: NativeLiveChoice['availability'],
  failed = false
): NativeLiveChoice => ({ pref, availability, failed })

describe('nativeLiveWanted', () => {
  it('automático: só liga com NVIDIA (o Chromium codificaria no processador)', () => {
    expect(nativeLiveWanted(choice(null, NVIDIA))).toBe(true)
    expect(nativeLiveWanted(choice(null, AMD))).toBe(false)
  })

  it('Windows: ligado sozinho com codificador na placa; VP8 só existe no Chromium', () => {
    expect(nativeLiveWanted(choice(null, WINDOWS))).toBe(true)
    expect(nativeLiveWanted(choice(null, { ...WINDOWS, auto: false }))).toBe(false)
    expect(nativeLiveWanted(choice(null, WINDOWS), 'vp8')).toBe(false)
    expect(nativeLiveWanted(choice(true, AMD), 'vp8')).toBe(true)
  })

  it('a escolha da pessoa vale nos dois sentidos', () => {
    expect(nativeLiveWanted(choice(true, AMD))).toBe(true)
    expect(nativeLiveWanted(choice(false, NVIDIA))).toBe(false)
    expect(nativeLiveWanted(choice(false, WINDOWS))).toBe(false)
  })

  it('sem helper, sem resposta do main ou depois de uma falha: Chromium', () => {
    expect(nativeLiveWanted(choice(true, MISSING))).toBe(false)
    expect(nativeLiveWanted(choice(true, null))).toBe(false)
    expect(nativeLiveWanted(choice(true, NVIDIA, true))).toBe(false)
  })
})

describe('o que o motor da live oferece', () => {
  const profile = (
    c: NativeLiveChoice,
    codec: 'auto' | 'vp8',
    onAir: ScreenProfile | null
  ): ScreenProfile => screenEngine(c, codec, onAir).profile

  it('próxima live: até 4K no motor nativo; desligado, com falha ou no Linux, o do Chromium', () => {
    expect(profile(choice(null, WINDOWS), 'auto', null)).toBe(NATIVE_PROFILE)
    expect(profile(choice(false, WINDOWS), 'auto', null)).toBe(CHROMIUM_PROFILE)
    expect(profile(choice(null, WINDOWS, true), 'auto', null)).toBe(CHROMIUM_PROFILE)
    expect(profile(choice(null, WINDOWS), 'vp8', null)).toBe(CHROMIUM_PROFILE)
    expect(profile(choice(null, NVIDIA), 'auto', null)).toBe(CHROMIUM_PROFILE)
  })

  it('live no ar: o motor dela, mesmo se a escolha para a próxima mudou', () => {
    expect(profile(choice(false, WINDOWS), 'vp8', NATIVE_PROFILE)).toBe(NATIVE_PROFILE)
    expect(profile(choice(true, WINDOWS), 'auto', CHROMIUM_PROFILE)).toBe(CHROMIUM_PROFILE)
  })

  it('os codecs são os do helper, e só o que está na placa conta como placa', () => {
    const codecs = { av1: null, h265: 'hardware', h264: 'software', vp8: 'software' }
    expect(screenEngine(choice(null, WINDOWS), 'auto', null).codecs).toEqual(codecs)
    expect(screenEngine(choice(null, WINDOWS), 'vp8', null).codecs).toEqual(codecs)
    expect(screenEngine(choice(false, WINDOWS), 'auto', null).codecs).toBeNull()
    expect(screenEngine(choice(null, NVIDIA), 'auto', null).codecs).toBeNull()
  })
})

describe('hasLayers', () => {
  it('só com a camada extra o envio tem nome (rid)', () => {
    expect(
      hasLayers([
        { type: 'outbound-rtp', rid: '' },
        { type: 'codec', rid: 'x' }
      ])
    ).toBe(false)
    expect(
      hasLayers([
        { type: 'outbound-rtp', rid: 'q' },
        { type: 'outbound-rtp', rid: 'f' }
      ])
    ).toBe(true)
  })
})

describe('preferência', () => {
  beforeEach(() => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value)
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('começa no automático e guarda a escolha', () => {
    expect(loadNativeLivePref()).toBeNull()
    saveNativeLivePref(true)
    expect(loadNativeLivePref()).toBe(true)
    saveNativeLivePref(false)
    expect(loadNativeLivePref()).toBe(false)
  })
})

describe('nativeQuality', () => {
  it('antes do seletor: a caixa e o bitrate do preset', () => {
    expect(nativeQuality({ resolution: '1080p', frameRate: 60 })).toEqual({
      width: 1920,
      height: 1080,
      fps: 60,
      maxBitrate: 7_000_000
    })
    expect(nativeQuality({ resolution: '720p', frameRate: 30 })).toEqual({
      width: 1280,
      height: 720,
      fps: 30,
      maxBitrate: 3_000_000
    })
  })

  it('4K a 60 fps no perfil nativo', () => {
    expect(
      nativeQuality(
        { resolution: 'source', frameRate: 60 },
        { width: 3840, height: 2160 },
        NATIVE_PROFILE
      )
    ).toEqual({
      width: 3840,
      height: 2160,
      fps: 60,
      maxBitrate: NATIVE_PROFILE.presets.source.bitrate[60]
    })
  })

  // Regressão: a caixa do tamanho da janela prendia a live nele quando ela crescia.
  it('com a fonte: o bitrate é o dela, a caixa segue a do preset (o helper não amplia)', () => {
    const small = { width: 1280, height: 720 }
    const { box, bitrate } = NATIVE_PROFILE.presets.source
    const quality = nativeQuality({ resolution: 'source', frameRate: 60 }, small, NATIVE_PROFILE)
    expect(quality).toMatchObject(box)
    expect(quality.maxBitrate).toBeLessThan(bitrate[60])
  })
})

describe('nativeStatsReport', () => {
  it('indexa pelo id, como o getStats()', () => {
    const report = nativeStatsReport([{ id: 'OT1', type: 'outbound-rtp' }, { type: 'codec' }])
    expect(report.get('OT1')).toEqual({ id: 'OT1', type: 'outbound-rtp' })
    expect(report.size).toBe(2)
  })
})

describe('stampNativeStats', () => {
  it('regressão: o helper manda o tempo do libwebrtc em µs; vale a hora de chegada, em ms', () => {
    const stats = stampNativeStats(
      [{ id: 'OT1', timestamp: 1_764_000_000_000_000 }],
      1_764_000_000_000
    )
    expect(stats[0]).toEqual({ id: 'OT1', timestamp: 1_764_000_000_000 })
  })

  it('continua certo se o helper passar a mandar ms (ou não mandar o tempo)', () => {
    const stats = stampNativeStats([{ id: 'a', timestamp: 1_764_000_000_000 }, { id: 'b' }], 5000)
    expect(stats.map((stat) => stat.timestamp)).toEqual([5000, 5000])
  })
})
