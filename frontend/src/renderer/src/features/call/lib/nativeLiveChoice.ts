import type { NativeLiveAvailability, NativeLiveQuality } from '../../../../../shared/nativeLive'
import { CHROMIUM_PROFILE, nativeProfile, type ScreenProfile } from './screenProfile'
import { screenEncoding, type ScreenShareQuality } from './screenShareQuality'

// Quando a live sai pelo motor nativo (helper concord-live, docs/adr/0031 e
// 0135) e como o degrau do app vira o comando do helper. Puro, para testar.

/** O que decide o motor da próxima live (o store nativeLiveStore tem tudo). */
export interface NativeLiveChoice {
  availability: NativeLiveAvailability | null
  /** O motor falhou várias vezes seguidas: por um tempo, segue pelo Chromium. */
  failed: boolean
}

/**
 * Liga o motor nativo? Sempre que a máquina tem um que serve: não é escolha da pessoa
 * (docs/adr/0135). O Chromium só entra se ele não existe aqui ou se falhou.
 */
export const nativeLiveWanted = ({ availability, failed }: NativeLiveChoice): boolean =>
  !failed && !!availability?.available && availability.auto

/** O que o motor oferece. `onAir`: o da live no ar; null = nenhuma (vale o da próxima). */
export function screenEngine(choice: NativeLiveChoice, onAir: ScreenProfile | null): ScreenProfile {
  if (onAir) return onAir
  return nativeLiveWanted(choice)
    ? nativeProfile(choice.availability?.encoders ?? [])
    : CHROMIUM_PROFILE
}

/**
 * O degrau para o helper: a caixa do preset (ele nunca amplia, e a janela pode crescer
 * no meio da live) e o bitrate do tamanho da fonte, igual ao da live do Chromium.
 */
export function nativeQuality(
  quality: ScreenShareQuality,
  source: { width?: number; height?: number } = {},
  profile: ScreenProfile = CHROMIUM_PROFILE
): NativeLiveQuality {
  const { maxBitrate, maxFramerate } = screenEncoding(quality, source, profile)
  return { ...profile.presets[quality.resolution].box, fps: maxFramerate, maxBitrate }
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
