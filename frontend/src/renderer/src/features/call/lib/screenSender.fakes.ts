import type { LocalParticipant } from 'livekit-client'
import { vi } from 'vitest'
import type { ScreenAdaptView } from '../store/screenAdaptStore'
import type { CodecFallback } from '../store/screenCodecFallbackStore'
import { H264_CONTENT_TYPE } from './screenCodecSupport'
import { H264_HIGH_CONTENT_TYPE } from './screenH264Profile'
import { ScreenSender } from './screenSender'
import { rememberScreenSource, rememberStreamQuality } from './screenShareQuality'

// Dublês dos testes da minha live na sala: a placa de vídeo, a captura e o participante.

/** getStats() do envio principal saindo nesse codec. */
export const sendingCodec = (mimeType: string): never =>
  new Map<string, Record<string, unknown>>([
    ['c1', { id: 'c1', type: 'codec', mimeType }],
    ['o1', { id: 'o1', type: 'outbound-rtp', kind: 'video', codecId: 'c1', bytesSent: 10 }]
  ]) as never

const limited = new Map([
  [
    'o1',
    {
      id: 'o1',
      type: 'outbound-rtp',
      kind: 'video',
      bytesSent: 1,
      qualityLimitationReason: 'bandwidth'
    }
  ]
])

/** Codecs que a placa de vídeo codifica (o resto, só o processador). */
type Card = { av1?: boolean; h265?: boolean; h264?: boolean; h264High?: boolean }

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
export function setup(options: Card & { storage?: Record<string, string> } = {}) {
  const data = new Map(Object.entries(options.storage ?? {}))
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v)
  })
  vi.stubGlobal('RTCRtpSender', {
    getCapabilities: () => ({
      codecs: ['video/H264', 'video/AV1', ...(options.h265 ? ['video/H265'] : [])].map(
        (mimeType) => ({ mimeType })
      )
    })
  })
  const hardware: Record<string, boolean> = {
    [H264_CONTENT_TYPE]: !!options.h264,
    [H264_HIGH_CONTENT_TYPE]: !!options.h264High,
    'video/AV1': !!options.av1,
    'video/H265': !!options.h265
  }
  vi.stubGlobal('navigator', {
    mediaCapabilities: {
      encodingInfo: async ({ video }: { video: { contentType: string } }) => ({
        supported: true,
        powerEfficient: !!hardware[video.contentType]
      })
    }
  })
  const video = {
    readyState: 'live',
    getSettings: () => ({ width: 1920, height: 1080 }),
    getConstraints: () => ({}),
    applyConstraints: vi.fn(async () => {}),
    contentHint: '',
    /** As cópias que a republicação abre (o servidor não aceita a mesma faixa duas vezes). */
    copies: [] as { of: unknown; contentHint: string; stop: ReturnType<typeof vi.fn> }[],
    clone: vi.fn(() => {
      const copy = { of: video, contentHint: '', stop: vi.fn() }
      video.copies.push(copy)
      return copy
    })
  }
  rememberScreenSource(video as unknown as MediaStreamTrack)
  let parameters = { encodings: [{ maxBitrate: 7_000_000, maxFramerate: 60, active: true }] }
  const sender = {
    getParameters: () => structuredClone(parameters),
    setParameters: vi.fn(async (next) => void (parameters = next)),
    getStats: async () => new Map()
  }
  const track = {
    mediaStreamTrack: video,
    sender,
    publishOptions: {},
    getRTCStatsReport: vi.fn(async () => limited),
    setDegradationPreference: vi.fn(async () => {}),
    replaceTrack: vi.fn(async () => {}),
    simulcastCodecs: new Map(),
    addSimulcastTrack: vi.fn(),
    setSimulcastTrackSender: vi.fn(async () => {})
  }
  const publication = { videoTrack: track, options: {} }
  const participant = {
    publishTrack: vi.fn<(...args: unknown[]) => Promise<typeof publication>>(async () => publication),
    unpublishTrack: vi.fn(async () => publication),
    getTrackPublication: vi.fn(() => publication)
  }
  const tracks: unknown[] = [video]
  const stream = {
    getVideoTracks: () => tracks,
    getAudioTracks: () => [],
    addTrack: (track: unknown) => void tracks.push(track)
  } as unknown as MediaStream
  rememberStreamQuality(stream, { resolution: '1080p', frameRate: 60 })
  const views: (ScreenAdaptView | null)[] = []
  const fallbacks: (CodecFallback | null)[] = []
  const screen = new ScreenSender(
    participant as unknown as LocalParticipant,
    () => true,
    (view) => views.push(view),
    (fallback) => fallbacks.push(fallback)
  )
  return { screen, participant, stream, sender, views, video, track, data, fallbacks }
}
