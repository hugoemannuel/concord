import type { ScreenStatsInput } from '../../call/lib/screenStats'
import { num, text, type Stat } from '../../call/lib/screenStatsFormat'
import type { EngineSignals } from './telemetryTypes'

// O motor da minha live em cada leitura (docs/adr/0136): por qual saiu, com que codificador
// e, no nativo, quanto cada etapa levou e onde os quadros se perderam. Puro.

const KEYS = [
  'captured',
  'captureUs',
  'converted',
  'convertUs',
  'encoded',
  'encodeUs',
  'busy',
  'refused',
  'fast'
] as const

/** O que o motor nativo soma desde que abriu (native/concord-live/src/win/meter.rs). */
export type EngineMeter = Record<(typeof KEYS)[number], number>

export interface EngineCounters {
  native: boolean
  /** null = Chromium, ou o helper do Linux, que não conta. */
  meter: EngineMeter | null
}

function meterOf(report: RTCStatsReport): EngineMeter | null {
  const stat = report.get('salinha-motor') as Stat | undefined
  if (!stat) return null
  return Object.fromEntries(KEYS.map((key) => [key, num(stat[key]) ?? 0])) as EngineMeter
}

export function engineCounters(input: ScreenStatsInput): EngineCounters {
  const native = Boolean(input.native)
  return { native, meter: native ? meterOf(input.report) : null }
}

/** É o mesmo motor, sem ter recomeçado? Se não, a leitura anterior não serve de base. */
export function sameEngine(now: EngineCounters, prev: EngineCounters | undefined): boolean {
  if (!prev) return true
  const restarted = Boolean(now.meter && prev.meter && now.meter.captured < prev.meter.captured)
  return now.native === prev.native && !restarted
}

/** O que o motor somou no intervalo; null = sem base ou sem contadores. */
export function meterDelta(
  now: EngineCounters,
  prev: EngineCounters | undefined
): EngineMeter | null {
  const { meter } = now
  const base = prev?.meter
  if (!meter || !base) return null
  return Object.fromEntries(
    KEYS.map((key) => [key, Math.max(0, meter[key] - base[key])])
  ) as EngineMeter
}

const perFrameMs = (micros: number, frames: number): number | null =>
  frames > 0 ? Math.round(micros / frames / 100) / 10 : null

/** Etapa a etapa; sem contadores, nada muda na amostra (o tempo do codec é o do WebRTC). */
function stages(delta: EngineMeter | null, seconds: number): Partial<StageSignals> {
  if (!delta) return {}
  return {
    source_fps: seconds > 0 ? Math.round((delta.captured * 10) / seconds) / 10 : null,
    capture_ms: perFrameMs(delta.captureUs, delta.captured),
    convert_ms: perFrameMs(delta.convertUs, delta.converted),
    codec_ms: perFrameMs(delta.encodeUs, delta.encoded),
    drop_capture: delta.busy,
    drop_encode: delta.refused
  }
}

type StageSignals = EngineSignals & { codec_ms: number | null }

export function engineSignals(
  input: ScreenStatsInput,
  stat: Stat,
  delta: EngineMeter | null,
  seconds: number
): Partial<StageSignals> {
  const target = num(stat.targetBitrate)
  return {
    engine: input.native ? 'nativo' : 'chromium',
    encoder: text(stat.encoderImplementation) ?? null,
    encoder_gpu: input.native?.gpu ?? null,
    target_kbps: target === null ? null : Math.round(target / 1000),
    ...stages(delta, seconds)
  }
}
