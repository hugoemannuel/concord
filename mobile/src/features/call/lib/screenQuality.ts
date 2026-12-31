// A qualidade da minha transmissão (o ScreenQualityControls do desktop). A captura do Android entrega a tela inteira a
// até 30 quadros por segundo: o que se escolhe é quanto dela sai do aparelho. Puro.

export const SCREEN_RESOLUTIONS = ['720p', '1080p', 'source'] as const
export const SCREEN_FRAME_RATES = [15, 30] as const
export type ScreenResolution = (typeof SCREEN_RESOLUTIONS)[number]
export type ScreenFrameRate = (typeof SCREEN_FRAME_RATES)[number]

export interface ScreenQuality {
  resolution: ScreenResolution
  frameRate: ScreenFrameRate
}

/** A de quem nunca escolheu, como no desktop. */
export const DEFAULT_SCREEN_QUALITY: ScreenQuality = { resolution: '1080p', frameRate: 30 }

const SHORT_SIDE: Record<ScreenResolution, number> = { '720p': 720, '1080p': 1080, source: Infinity }
const BITRATE: Record<ScreenResolution, Record<ScreenFrameRate, number>> = {
  '720p': { 15: 1_800_000, 30: 3_000_000 },
  '1080p': { 15: 2_700_000, 30: 4_500_000 },
  source: { 15: 3_600_000, 30: 6_000_000 }
}
const LOWEST_BITRATE = 150_000

/** O que a telemetria compara com o que saiu: o fps e a altura escolhidos (null = o tamanho da tela). */
export function requestedOf({ resolution, frameRate }: ScreenQuality): { requestedFps: number; requestedHeight: number | null } {
  return { requestedFps: frameRate, requestedHeight: resolution === 'source' ? null : SHORT_SIDE[resolution] }
}

/** O que foi salvo no aparelho, com o padrão no lugar do que estiver estranho. */
export function screenQualityFrom(data: unknown): ScreenQuality {
  const saved = (data ?? {}) as Partial<ScreenQuality>
  return {
    resolution: SCREEN_RESOLUTIONS.find((r) => r === saved.resolution) ?? DEFAULT_SCREEN_QUALITY.resolution,
    frameRate: SCREEN_FRAME_RATES.find((f) => f === saved.frameRate) ?? DEFAULT_SCREEN_QUALITY.frameRate
  }
}

export interface ScreenEncoding {
  maxBitrate?: number
  maxFramerate?: number
  scaleResolutionDownBy?: number
}

/**
 * Ajusta as camadas do envio, da menor para a maior (cada uma tem metade do lado da seguinte, como o LiveKit faz). As
 * contas partem sempre da tela, e não do valor de antes: trocar de qualidade várias vezes não acumula.
 */
export function tuneEncodings(encodings: ScreenEncoding[], quality: ScreenQuality, shortSide: number): void {
  const down = Math.max(1, shortSide / SHORT_SIDE[quality.resolution])
  encodings.forEach((encoding, i) => {
    const half = 2 ** (encodings.length - 1 - i)
    encoding.scaleResolutionDownBy = down * half
    encoding.maxFramerate = quality.frameRate
    encoding.maxBitrate = Math.max(LOWEST_BITRATE, Math.floor(BITRATE[quality.resolution][quality.frameRate] / half ** 2))
  })
}

interface ScreenTrack {
  sender?: { getParameters(): { encodings: ScreenEncoding[] }; setParameters(params: never): Promise<void> }
  mediaStreamTrack: { getSettings(): { width?: number; height?: number } }
}

/** Aplica no envio que já está no ar, sem parar a transmissão. */
export async function tuneScreenTrack(track: ScreenTrack | undefined, quality: ScreenQuality): Promise<void> {
  if (!track?.sender) return
  const { width = 0, height = 0 } = track.mediaStreamTrack.getSettings()
  const params = track.sender.getParameters()
  tuneEncodings(params.encodings, quality, Math.min(width, height))
  await track.sender.setParameters(params as never)
}
