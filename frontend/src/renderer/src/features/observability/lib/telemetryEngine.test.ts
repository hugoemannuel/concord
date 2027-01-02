import { describe, expect, it } from 'vitest'
import type { ScreenStatsInput } from '../../call/lib/screenStats'
import { sampleEvents } from './telemetryEvents'
import type { SampleResult } from './telemetrySample'
import { shareSample } from './telemetryShare'
import { emptySample } from './telemetryTypes'

const METER = {
  id: 'salinha-motor',
  type: 'salinha-motor',
  captured: 1000,
  captureUs: 2_000_000,
  converted: 1000,
  convertUs: 500_000,
  encoded: 900,
  encodeUs: 4_500_000,
  busy: 5,
  refused: 10,
  fast: 0
}

/** O que o motor nativo soma num intervalo de 20 s. */
const later = (over: Partial<typeof METER> = {}): typeof METER => ({
  ...METER,
  captured: 2200,
  captureUs: 5_600_000,
  converted: 2160,
  convertUs: 964_000,
  encoded: 2060,
  encodeUs: 10_300_000,
  busy: 15,
  refused: 40,
  ...over
})

const OUT = {
  id: 'o1',
  type: 'outbound-rtp',
  kind: 'video',
  codecId: 'c1',
  bytesSent: 1_000_000,
  framesEncoded: 900,
  totalEncodeTime: 30,
  targetBitrate: 18_000_000,
  encoderImplementation: 'NVENC H.265 (Salinha)'
}

function input(
  timestamp: number,
  meter: object | null,
  native: ScreenStatsInput['native'] = { gpu: 'RTX 4070' }
): ScreenStatsInput {
  const out = { ...OUT, timestamp, framesEncoded: 900 + timestamp / 20 }
  const stats = [
    out,
    { id: 'c1', type: 'codec', mimeType: 'video/H265' },
    ...(meter ? [meter] : [])
  ]
  return {
    local: true,
    enabled: true,
    streamState: 'active',
    requestedFps: 60,
    native,
    report: new Map(stats.map((s) => [(s as { id: string }).id, s])) as unknown as RTCStatsReport
  }
}

const read = (i: ScreenStatsInput, prev: SampleResult | null = null): SampleResult =>
  shareSample(i, prev?.counters ?? null, 0)!

describe('os sinais do motor (ADR 0136)', () => {
  it('nativo: placa, encoder, fps da fonte, tempo e perdas de cada etapa no intervalo', () => {
    const first = read(input(20_000, METER))
    const { sample } = read(input(40_000, later()), first)
    expect(sample).toMatchObject({
      engine: 'nativo',
      encoder: 'NVENC H.265 (Salinha)',
      encoder_gpu: 'RTX 4070',
      target_kbps: 18_000,
      source_fps: 60,
      capture_ms: 3,
      convert_ms: 0.4,
      codec_ms: 5,
      drop_capture: 10,
      drop_encode: 30
    })
  })

  it('a primeira leitura é só a base: nada do que já tinha somado', () => {
    expect(read(input(20_000, METER)).sample).toMatchObject({
      engine: 'nativo',
      source_fps: null,
      capture_ms: null,
      drop_encode: null
    })
  })

  it('tela parada: a fonte não entregou nada, e não é perda', () => {
    const first = read(input(20_000, METER))
    expect(read(input(40_000, METER), first).sample).toMatchObject({
      source_fps: 0,
      capture_ms: null,
      codec_ms: null,
      drop_capture: 0
    })
  })

  it('Chromium: só o motor, o encoder e a banda pedida; o tempo é o do WebRTC', () => {
    const first = read(input(20_000, null, null))
    const { sample } = read(input(40_000, null, null), first)
    expect(sample).toMatchObject({
      engine: 'chromium',
      encoder_gpu: null,
      target_kbps: 18_000,
      source_fps: null,
      drop_encode: null,
      codec_ms: 0
    })
  })

  it('helper sem os contadores (Linux): nativo, com o tempo do WebRTC', () => {
    const first = read(input(20_000, null))
    expect(read(input(40_000, null), first).sample).toMatchObject({
      engine: 'nativo',
      source_fps: null,
      codec_ms: 0
    })
  })

  // A live que o Chromium assume é a mesma sessão, com contadores que começam do zero.
  it('trocou de motor ou recomeçou: a leitura vira base, sem diferença inventada', () => {
    const native = read(input(20_000, METER))
    const chromium = read(input(40_000, null, null), native)
    expect(chromium.sample).toMatchObject({ engine: 'chromium', seconds: 0, bitrate_kbps: null })
    const restarted = read(input(40_000, { ...METER, captured: 3 }), native)
    expect(restarted.sample).toMatchObject({ seconds: 0, source_fps: null, drop_encode: null })
  })

  it('a placa não acompanhou: um evento quando passa para o modo rápido', () => {
    const first = read(input(20_000, METER))
    const fast = read(input(40_000, later({ fast: 1 })), first)
    const events = (r: SampleResult): string[] =>
      sampleEvents('transmite', r.sample, r.sample, r).map((e) => `${e.type}: ${e.detail}`)
    expect(events(fast)).toEqual(['encoder_rapido: NVENC H.265 (Salinha) · H265'])
    expect(events(read(input(60_000, later({ fast: 1 })), fast))).toEqual([])
    expect(sampleEvents('transmite', null, emptySample())).toEqual([])
  })

  it('motor nativo com placa: na placa, mesmo antes do 1º quadro (o WebRTC ainda diz que não)', () => {
    const early = input(20_000, METER)
    const out = [...(early.report as unknown as Map<string, Record<string, unknown>>).values()]
    out.filter((s) => s.type === 'outbound-rtp').forEach((s) => (s.powerEfficientEncoder = false))
    expect(read(early).sample.hardware).toBe(true)
  })
})
