import type { NativeLiveEncoder, NativeLiveMax } from '../../../../../shared/nativeLive'

// O que cada motor da live oferece: as resoluções, até onde vai a "Fonte", o
// bitrate de cada degrau e a qualidade de quem nunca escolheu. O Chromium (app
// web e reserva do desktop) para em 1440p; o motor nativo vai até 4K a 60 fps
// (docs/adr/0135). Os bitrates do app ficam todos aqui.

export type ScreenResolution = '720p' | '1080p' | '1440p' | 'source'

export interface ScreenPreset {
  /** Tamanho máximo: a tela cabe nele sem ampliar. */
  box: { width: number; height: number }
  /** Teto de bitrate (bps) por quadros por segundo. */
  bitrate: Record<30 | 60, number>
}

export interface ScreenProfile {
  /** As que a pessoa escolhe, da menor para a maior. */
  resolutions: readonly ScreenResolution[]
  /** As que ele acompanha a 60 fps. */
  fast: readonly ScreenResolution[]
  presets: Record<ScreenResolution, ScreenPreset>
  /** Para quem nunca escolheu. */
  initial: { resolution: ScreenResolution; frameRate: 30 | 60 }
  /** Já é o do codificador do processador. */
  software?: boolean
}

const HD = { width: 1280, height: 720 }
const FULL_HD = { width: 1920, height: 1080 }
const QHD = { width: 2560, height: 1440 }
const UHD = { width: 3840, height: 2160 }

/** Fonte até 1440p, o teto do Chromium (e dos apps de live). */
const CHROMIUM_TOP: ScreenPreset = { box: QHD, bitrate: { 30: 8_000_000, 60: 10_000_000 } }

/**
 * Bitrate de referência do mercado (Twitch: 720p30 3, 720p60 4,5, 1080p30 4,5,
 * 1080p60 6–8 Mbps; YouTube 1440p 6–13). Ver docs/adr/0020.
 */
export const CHROMIUM_PROFILE: ScreenProfile = {
  resolutions: ['720p', '1080p', 'source'],
  fast: ['720p', '1080p', 'source'],
  presets: {
    '720p': { box: HD, bitrate: { 30: 3_000_000, 60: 4_500_000 } },
    '1080p': { box: FULL_HD, bitrate: { 30: 4_500_000, 60: 7_000_000 } },
    // Não é oferecida: quem a escolheu no motor nativo cai na Fonte.
    '1440p': CHROMIUM_TOP,
    source: CHROMIUM_TOP
  },
  initial: { resolution: '1080p', frameRate: 30 }
}

/** O motor nativo do Windows: Fonte até 4K. */
export const NATIVE_PROFILE: ScreenProfile = {
  resolutions: ['720p', '1080p', '1440p', 'source'],
  fast: ['720p', '1080p', '1440p', 'source'],
  presets: {
    '720p': { box: HD, bitrate: { 30: 3_000_000, 60: 4_500_000 } },
    '1080p': { box: FULL_HD, bitrate: { 30: 5_000_000, 60: 8_000_000 } },
    '1440p': { box: QHD, bitrate: { 30: 9_000_000, 60: 14_000_000 } },
    source: { box: UHD, bitrate: { 30: 16_000_000, 60: 25_000_000 } }
  },
  initial: { resolution: 'source', frameRate: 60 }
}

/** Até onde vai a Fonte, para a legenda: "1440p" ou "4K". */
export function sourceLimit({ presets }: ScreenProfile): string {
  const { height } = presets.source.box
  return height >= UHD.height ? '4K' : `${height}p`
}

/** O perfil até um tamanho; a Fonte para nele, com a banda do preset que o cobre. */
function upTo(profile: ScreenProfile, width: number, height: number): ScreenProfile {
  const { resolutions, fast, presets } = profile
  const box = {
    width: Math.min(width, presets.source.box.width),
    height: Math.min(height, presets.source.box.height)
  }
  const inside = (a: ScreenPreset['box'], b: ScreenPreset['box']): boolean =>
    a.width <= b.width && a.height <= b.height
  const fits = (r: ScreenResolution): boolean => r === 'source' || inside(presets[r].box, box)
  const cover = resolutions.find((r) => inside(box, presets[r].box)) ?? 'source'
  return {
    ...profile,
    resolutions: resolutions.filter(fits),
    fast: fast.filter(fits),
    presets: { ...presets, source: { box, bitrate: presets[cover].bitrate } }
  }
}

/** O teto de banda do codificador do processador. */
const SOFTWARE_BITRATE = 8_000_000

/**
 * O que o processador acompanha (native/concord-live/src/win/software.rs): o maior tamanho
 * vai a `maxFps`, e o que for menor que ele, a 60 fps.
 */
export function softwareProfile(native: ScreenProfile, maxFps = 30): ScreenProfile {
  if (native.software) return native
  const { resolutions, presets, ...profile } = upTo(native, FULL_HD.width, FULL_HD.height)
  const cap = ({ box, bitrate }: ScreenPreset): ScreenPreset => ({
    box,
    bitrate: {
      30: Math.min(bitrate[30], SOFTWARE_BITRATE),
      60: Math.min(bitrate[60], SOFTWARE_BITRATE)
    }
  })
  const strong = resolutions.includes('1080p')
  const slow: readonly ScreenResolution[] = maxFps < 60 ? [strong ? '1080p' : '720p', 'source'] : []
  return {
    ...profile,
    software: true,
    resolutions,
    fast: resolutions.filter((r) => !slow.includes(r)),
    initial: { resolution: strong ? '1080p' : '720p', frameRate: 30 },
    presets: {
      '720p': cap(presets['720p']),
      '1080p': cap(presets['1080p']),
      '1440p': cap(presets['1440p']),
      source: cap(presets.source)
    }
  }
}

/**
 * O que a live no ar oferece: o codificador que abriu pode ir menos longe do que a máquina
 * anunciou (placa ocupada ou antiga; sem nenhuma, o processador).
 */
export function onAirProfile(
  profile: ScreenProfile,
  codec: string,
  max: NativeLiveMax | undefined
): ScreenProfile {
  const reached = max ? upTo(profile, max.width, max.height) : profile
  return codec === 'vp9' ? softwareProfile(reached, max?.fps) : reached
}

/**
 * O perfil do motor nativo nesta máquina: a Fonte vai até o maior tamanho que
 * algum codificador aceita, e só aparecem as resoluções que cabem nele. Sem a lista dos
 * codificadores (Linux), fica o que a live do Chromium faz.
 */
export function nativeProfile(encoders: readonly NativeLiveEncoder[]): ScreenProfile {
  if (encoders.length === 0) return CHROMIUM_PROFILE
  const width = Math.max(...encoders.map((encoder) => encoder.maxWidth))
  const height = Math.max(...encoders.map((encoder) => encoder.maxHeight))
  if (width >= UHD.width && height >= UHD.height) return NATIVE_PROFILE
  const profile = upTo(NATIVE_PROFILE, width, height)
  if (encoders.some((encoder) => encoder.hardware)) return profile
  return softwareProfile(profile, Math.max(...encoders.map((encoder) => encoder.maxFps)))
}
