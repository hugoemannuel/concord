import type {
  NativeLiveAvailability,
  NativeLiveCodec,
  NativeLiveQuality
} from '../../../../../shared/nativeLive'
import type { ScreenCodecPreference } from './screenCodec'
import type { CodecEncoder, ScreenCodecSupport } from './screenCodecSupport'
import { CHROMIUM_PROFILE, nativeProfile, type ScreenProfile } from './screenProfile'
import { captureSize, screenEncoding, type ScreenShareQuality } from './screenShareQuality'

// Quando a live sai pelo motor nativo (helper concord-live, docs/adr/0031 e
// 0135) e como o degrau do app vira o comando do helper. Puro, para testar.

export const NATIVE_LIVE_KEY = 'salinha:native-live'

/** null = automático (ver NativeLiveAvailability.auto). */
export function loadNativeLivePref(): boolean | null {
  try {
    const value = localStorage.getItem(NATIVE_LIVE_KEY)
    return value === '1' ? true : value === '0' ? false : null
  } catch {
    return null
  }
}

export function saveNativeLivePref(on: boolean): void {
  try {
    localStorage.setItem(NATIVE_LIVE_KEY, on ? '1' : '0')
  } catch {
    /* Sem armazenamento: vale só nesta escolha. */
  }
}

/** O que decide o motor da próxima live (o store nativeLiveStore tem tudo menos o codec). */
export interface NativeLiveChoice {
  pref: boolean | null
  availability: NativeLiveAvailability | null
  /** O motor falhou nesta sessão do app: segue pelo Chromium. */
  failed: boolean
}

/**
 * Liga o motor nativo? Precisa do helper; a escolha da pessoa vale, e no
 * automático vale o que a máquina codifica. VP8 (escolhido em Avançado) só
 * existe no Chromium.
 */
export function nativeLiveWanted(
  { pref, availability, failed }: NativeLiveChoice,
  codec: ScreenCodecPreference = 'auto'
): boolean {
  if (!availability?.available || failed) return false
  if (availability.picker && codec === 'vp8') return false
  return pref ?? availability.auto
}

/** O motor da live, para as opções de qualidade. */
export interface ScreenEngine {
  /** Resoluções, limites e padrão. */
  profile: ScreenProfile
  /** O que a placa codifica, segundo o helper; null = quem responde é o Chromium. */
  codecs: ScreenCodecSupport | null
}

/** `live`: a live no ar é nativa?; null = nenhuma no ar (vale o motor da próxima). */
export function screenEngine(
  choice: NativeLiveChoice,
  codec: ScreenCodecPreference,
  live: boolean | null
): ScreenEngine {
  const { availability } = choice
  const native = live ?? nativeLiveWanted(choice, codec)
  // O codec vale para a próxima: VP8 escolhido não esconde o que o helper codifica.
  const asksHelper = availability?.picker && nativeLiveWanted(choice)
  return {
    profile: native ? nativeProfile(availability?.encoders ?? []) : CHROMIUM_PROFILE,
    codecs: asksHelper ? nativeCodecSupport(availability) : null
  }
}

/** Sem VP8 no motor nativo, a escolha dela nunca chega aqui no Windows; no Linux só há H.264. */
export const nativeCodec = (codec: ScreenCodecPreference): NativeLiveCodec =>
  codec === 'vp8' ? 'auto' : codec

/** O que a placa codifica, segundo o helper, no formato das opções de codec. */
export function nativeCodecSupport(availability: NativeLiveAvailability): ScreenCodecSupport {
  const where = (codec: string): CodecEncoder => {
    const found = availability.encoders.filter((encoder) => encoder.codec === codec)
    if (found.length === 0) return null
    return found.some((encoder) => encoder.hardware) ? 'hardware' : 'software'
  }
  return { av1: where('av1'), h265: where('h265'), h264: where('h264'), vp8: 'software' }
}

/** O interruptor do modal: o que vale agora (a escolha, ou o automático). */
export function nativeLiveToggleValue(
  pref: boolean | null,
  availability: NativeLiveAvailability | null
): boolean {
  return nativeLiveWanted({ pref, availability, failed: false })
}

/**
 * O degrau em pixels/fps/bitrate, igual ao da live do Chromium. Sem a fonte
 * (antes do seletor), a caixa do preset; o helper nunca amplia.
 */
export function nativeQuality(
  quality: ScreenShareQuality,
  source: { width?: number; height?: number } = {},
  profile: ScreenProfile = CHROMIUM_PROFILE
): NativeLiveQuality {
  const { width, height } = captureSize(quality.resolution, source, profile)
  const { maxBitrate, maxFramerate } = screenEncoding(quality, source, profile)
  return { width, height, fps: maxFramerate, maxBitrate }
}

/** O helper publicou a camada extra de 720p? Só com camadas o WebRTC dá nome (rid) a cada uma. */
export const hasLayers = (stats: Record<string, unknown>[]): boolean =>
  stats.some((stat) => stat.type === 'outbound-rtp' && typeof stat.rid === 'string' && stat.rid !== '')

/** As estatísticas do helper (nomes do WebRTC) como um RTCStatsReport. */
export function nativeStatsReport(stats: Record<string, unknown>[]): RTCStatsReport {
  return new Map(stats.map((stat, index) => [String(stat.id ?? index), stat])) as unknown as RTCStatsReport
}

/**
 * O tempo de cada estatística é a hora em que chegaram (ms, como o getStats()
 * do navegador). O helper manda o `timestamp` do libwebrtc em µs
 * (`RTCStats::ToJson`), e o app lia como ms: fps, captura, kbps e duração da
 * live nativa saíam 1000 vezes menores (ADR 0073). Com a hora de chegada não
 * importa a unidade nem o relógio do helper, inclusive se ele mudar.
 */
export function stampNativeStats(
  stats: Record<string, unknown>[],
  receivedAt: number
): Record<string, unknown>[] {
  return stats.map((stat) => ({ ...stat, timestamp: receivedAt }))
}
