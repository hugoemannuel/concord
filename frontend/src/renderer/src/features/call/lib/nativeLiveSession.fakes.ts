import { expect, vi } from 'vitest'
import type { NativeLiveEvent, NativeLiveStart } from '../../../../../shared/nativeLive'
import { NativeLiveSession, type NativeLiveBridge, type NativeLiveDeps } from './nativeLiveSession'
import { CHROMIUM_PROFILE } from './screenProfile'

// Dublês dos testes da live pelo motor nativo: o helper falso e uma sessão pronta.

export const OUTBOUND = {
  id: 'OT1',
  type: 'outbound-rtp',
  kind: 'video',
  active: true,
  codecId: 'C1',
  mediaSourceId: 'S1',
  frameHeight: 1080,
  framesPerSecond: 30,
  bytesSent: 1000,
  qualityLimitationReason: 'none',
  encoderImplementation: 'VAAPI H264 Encoder',
  powerEfficientEncoder: true
}
export const CODEC = { id: 'C1', type: 'codec', mimeType: 'video/H264' }

export class FakeBridge implements NativeLiveBridge {
  started: NativeLiveStart[] = []
  qualities: NativeLiveStart['quality'][] = []
  stops = 0
  accept = true
  private listener: ((event: NativeLiveEvent) => void) | null = null

  async start(start: NativeLiveStart): Promise<boolean> {
    this.started.push(start)
    return this.accept
  }
  setQuality(quality: NativeLiveStart['quality']): void {
    this.qualities.push(quality)
  }
  stop(): void {
    this.stops++
  }
  onEvent(cb: (event: NativeLiveEvent) => void): () => void {
    this.listener = cb
    return () => (this.listener = null)
  }
  emit(event: NativeLiveEvent): void {
    this.listener?.(event)
  }
  get listening(): boolean {
    return this.listener !== null
  }
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
export function setup(over: Partial<NativeLiveDeps> = {}) {
  const bridge = new FakeBridge()
  const deps: NativeLiveDeps = {
    bridge,
    url: 'wss://salinha.example',
    token: async () => ({ token: 'jwt', identity: 'eu:screen' }),
    simulcast: true,
    codec: 'auto',
    profile: CHROMIUM_PROFILE,
    surface: null,
    resume: false,
    onPreview: vi.fn(),
    onView: vi.fn(),
    onEnded: vi.fn(),
    ...over
  }
  const session = new NativeLiveSession(deps, { resolution: '1080p', frameRate: 30 })
  return { bridge, deps, session }
}

export const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
export async function startLive(over: Partial<NativeLiveDeps> = {}) {
  const ctx = setup(over)
  const started = ctx.session.start()
  await flush()
  ctx.bridge.emit({ event: 'capturing', width: 2560, height: 1440 })
  ctx.bridge.emit({ event: 'published', codec: 'h264', audio: false })
  expect(await started).toBe('started')
  return ctx
}
