import { CHROMIUM_PROFILE, type ScreenProfile, type ScreenResolution } from './screenProfile'

export type ScreenShareQuality = {
  resolution: ScreenResolution
  frameRate: 30 | 60
}

export const DEFAULT_SCREEN_QUALITY: ScreenShareQuality = CHROMIUM_PROFILE.initial
const STORAGE_KEY = 'salinha:screen-share-quality'
let memoryQuality: ScreenShareQuality | null = null
const streamQualities = new WeakMap<MediaStream, ScreenShareQuality>()
const screenSources = new WeakMap<MediaStreamTrack, MediaTrackSettings>()

/** Guarda a fonte antes de reduzir a captura, permitindo aumentar a qualidade depois. */
export function rememberScreenSource(track: MediaStreamTrack): void {
  screenSources.set(track, { ...track.getSettings() })
}

export function screenSource(track: MediaStreamTrack): MediaTrackSettings {
  return screenSources.get(track) ?? track.getSettings()
}

const RESOLUTIONS: readonly unknown[] = ['720p', '1080p', '1440p', 'source']

/** O padrão antigo ficava gravado a cada live, mesmo sem a pessoa mexer (sem `chosen`). */
const oldDefault = (value: Record<string, unknown>): boolean =>
  value.chosen !== true &&
  value.resolution === DEFAULT_SCREEN_QUALITY.resolution &&
  value.frameRate === DEFAULT_SCREEN_QUALITY.frameRate

/** A escolha guardada; null = a pessoa nunca escolheu. */
function savedQuality(): ScreenShareQuality | null {
  if (memoryQuality) return memoryQuality
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!value || oldDefault(value)) return null
    if (RESOLUTIONS.includes(value.resolution) && [30, 60].includes(value.frameRate))
      return { resolution: value.resolution, frameRate: value.frameRate }
  } catch {
    /* Preferências indisponíveis ou inválidas: usa o padrão. */
  }
  return null
}

/**
 * A escolha até onde o motor vai: resolução que ele não oferece (1440p no Chromium) vira
 * a Fonte, que ele limita, e 60 fps só onde ele acompanha.
 */
export function qualityFor(
  { resolution, frameRate }: ScreenShareQuality,
  { resolutions, fast }: ScreenProfile
): ScreenShareQuality {
  const offered = resolutions.includes(resolution) ? resolution : 'source'
  return { resolution: offered, frameRate: fast.includes(offered) ? frameRate : 30 }
}

export function loadScreenQuality(profile: ScreenProfile = CHROMIUM_PROFILE): ScreenShareQuality {
  return qualityFor(savedQuality() ?? profile.initial, profile)
}

export function saveScreenQuality(quality: ScreenShareQuality): void {
  memoryQuality = { ...quality }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...quality, chosen: true }))
  } catch {
    /* Compartilhar continua funcionando sem armazenamento local. */
  }
}

const evenDimension = (value: number): number => Math.max(2, Math.floor(value) & ~1)

/** Tamanho da fonte dentro da caixa do preset, sem ampliar nem alterar proporção. */
export function captureSize(
  resolution: ScreenResolution,
  source: MediaTrackSettings,
  profile: ScreenProfile = CHROMIUM_PROFILE
): { width: number; height: number } {
  const { box } = profile.presets[resolution]
  const width = source.width || box.width
  const height = source.height || box.height
  const scale = Math.min(1, box.width / width, box.height / height)
  return {
    width: evenDimension(width * scale),
    height: evenDimension(height * scale)
  }
}

/** Ajusta a fonte dentro da caixa escolhida, sem ampliar nem alterar proporção. */
export function screenVideoConstraints(
  quality: ScreenShareQuality,
  source: MediaTrackSettings
): MediaTrackConstraints {
  const size = captureSize(quality.resolution, source)
  return {
    frameRate: { ideal: quality.frameRate, max: quality.frameRate },
    width: { max: size.width },
    height: { max: size.height }
  }
}

/**
 * Fonte: o bitrate do maior preset que cabe nela (de 1080p para cima), crescendo
 * com os pixels até o do preset seguinte.
 */
function sourceBitrate(
  { width, height }: { width: number; height: number },
  fps: ScreenShareQuality['frameRate'],
  profile: ScreenProfile
): number {
  const steps = profile.resolutions.filter((r) => r !== '720p').map((r) => profile.presets[r])
  const pixels = width * height
  const above = steps.findIndex(({ box }) => box.width * box.height >= pixels)
  if (above === 0) return steps[0].bitrate[fps]
  const next = steps.at(above)!
  const under = steps.at(above - 1)!
  const grown = (under.bitrate[fps] * pixels) / (under.box.width * under.box.height)
  return Math.min(next.bitrate[fps], grown)
}

export function screenEncoding(
  quality: ScreenShareQuality,
  source: MediaTrackSettings = {},
  profile: ScreenProfile = CHROMIUM_PROFILE
): {
  maxBitrate: number
  maxFramerate: number
} {
  const fps = quality.frameRate
  const maxBitrate =
    quality.resolution === 'source'
      ? sourceBitrate(captureSize('source', source, profile), fps, profile)
      : profile.presets[quality.resolution].bitrate[fps]
  return { maxBitrate: Math.round(maxBitrate), maxFramerate: fps }
}

export function rememberStreamQuality(stream: MediaStream, quality: ScreenShareQuality): void {
  streamQualities.set(stream, { ...quality })
}

export function streamQuality(stream: MediaStream): ScreenShareQuality {
  return { ...(streamQualities.get(stream) ?? DEFAULT_SCREEN_QUALITY) }
}

/**
 * Jogo (60 fps) = 'motion'; texto e apresentação (30 fps) = 'detail'. A
 * resolução é sempre mantida: o WebRTC sozinho derrubava para 180p (rampa da
 * banda) ou segurava 1080p a 5 fps. Quem troca de degrau, sem nunca passar de
 * 720p30, é o controlador (screenAdaptController). Ver docs/adr/0020.
 */
export function screenMotion(frameRate: ScreenShareQuality['frameRate']): {
  contentHint: 'motion' | 'detail'
  degradationPreference: RTCDegradationPreference
} {
  return {
    contentHint: frameRate === 60 ? 'motion' : 'detail',
    degradationPreference: 'maintain-resolution'
  }
}
