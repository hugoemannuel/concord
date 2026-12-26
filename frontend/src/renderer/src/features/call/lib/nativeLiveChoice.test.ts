import { describe, expect, it } from 'vitest'
import { CHROMIUM_PROFILE, NATIVE_PROFILE } from './screenProfile'
import {
  hasLayers,
  nativeLiveWanted,
  nativeQuality,
  nativeStatsReport,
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
  availability: NativeLiveChoice['availability'],
  failed = false
): NativeLiveChoice => ({ availability, failed })

describe('nativeLiveWanted', () => {
  it('Windows: sempre, com ou sem codificador na placa', () => {
    expect(nativeLiveWanted(choice(WINDOWS))).toBe(true)
    expect(nativeLiveWanted(choice({ ...WINDOWS, encoders: [CPU] }))).toBe(true)
  })

  it('Linux: só com NVIDIA (o Chromium codificaria no processador)', () => {
    expect(nativeLiveWanted(choice(NVIDIA))).toBe(true)
    expect(nativeLiveWanted(choice(AMD))).toBe(false)
  })

  it('sem helper, sem resposta do main ou depois de falhar seguido: Chromium', () => {
    expect(nativeLiveWanted(choice(MISSING))).toBe(false)
    expect(nativeLiveWanted(choice(null))).toBe(false)
    expect(nativeLiveWanted(choice(WINDOWS, true))).toBe(false)
  })
})

describe('o que o motor da live oferece', () => {
  it('próxima live: até 4K no motor nativo; com falha ou no Linux, o do Chromium', () => {
    expect(screenEngine(choice(WINDOWS), null)).toBe(NATIVE_PROFILE)
    expect(screenEngine(choice(WINDOWS, true), null)).toBe(CHROMIUM_PROFILE)
    expect(screenEngine(choice(NVIDIA), null)).toBe(CHROMIUM_PROFILE)
  })

  it('live no ar: o motor dela, mesmo se o da próxima for outro', () => {
    expect(screenEngine(choice(WINDOWS, true), NATIVE_PROFILE)).toBe(NATIVE_PROFILE)
    expect(screenEngine(choice(WINDOWS), CHROMIUM_PROFILE)).toBe(CHROMIUM_PROFILE)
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
