// Coletor em memória dos eventos de React.Profiler (docs/adr/0143).
// Mantém agregados por (screen, phase) e até 10 amostras lentas/representativas.

export const RENDER_BOUNDS = [1, 2, 4, 8, 16, 33, 50, 100, 200, 500, 1000] as const
export const SLOW_RENDER_MS = 16
export const MAX_SAMPLES = 10

export type RenderPhase = 'mount' | 'update'

export interface RenderWindowPayload {
  screen: string
  phase: RenderPhase
  renders: number
  slow_renders: number
  total_ms: number
  base_total_ms: number
  max_ms: number
  buckets: number[]
}

export interface RenderSamplePayload {
  screen: string
  phase: RenderPhase
  actual_ms: number
  base_ms: number
  route_pattern: string
}

export interface RenderBatchPayload {
  session_id: string
  target: 'desktop' | 'web'
  app_version: string
  windows: RenderWindowPayload[]
  samples: RenderSamplePayload[]
}

interface WindowAcc {
  screen: string
  phase: RenderPhase
  renders: number
  slowRenders: number
  totalMs: number
  baseTotalMs: number
  maxMs: number
  buckets: number[]
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const NUM_SEG_RE = /\/\d+(?=\/|$)/g

export function bucketIndexFor(ms: number): number {
  const safe = ms < 0 ? 0 : ms
  for (let i = 0; i < RENDER_BOUNDS.length; i++) {
    if (safe <= RENDER_BOUNDS[i]) return i
  }
  return RENDER_BOUNDS.length
}

/** Troca UUIDs e IDs numéricos por `:id` para não gravar URLs sensíveis. */
export function sanitizeRoutePattern(rawPath: string): string {
  const clean = rawPath.split('?')[0].split('#')[0].trim()
  if (!clean) return '/'
  return clean.replace(UUID_RE, ':id').replace(NUM_SEG_RE, '/:id').slice(0, 80)
}

export function normalizePhase(phase: 'mount' | 'update' | 'nested-update'): RenderPhase {
  return phase === 'mount' ? 'mount' : 'update'
}

export class RenderCollector {
  private windows = new Map<string, WindowAcc>()
  private samples: RenderSamplePayload[] = []

  record(
    screen: string,
    rawPhase: 'mount' | 'update' | 'nested-update',
    actualDuration: number,
    baseDuration: number,
    routePath: string
  ): void {
    const phase = normalizePhase(rawPhase)
    const actual = Number.isFinite(actualDuration) && actualDuration > 0 ? actualDuration : 0
    const base = Number.isFinite(baseDuration) && baseDuration > 0 ? baseDuration : 0
    const key = `${screen}:${phase}`
    let acc = this.windows.get(key)
    if (!acc) {
      acc = {
        screen,
        phase,
        renders: 0,
        slowRenders: 0,
        totalMs: 0,
        baseTotalMs: 0,
        maxMs: 0,
        buckets: new Array<number>(RENDER_BOUNDS.length + 1).fill(0)
      }
      this.windows.set(key, acc)
    }
    acc.renders++
    if (actual >= SLOW_RENDER_MS) acc.slowRenders++
    acc.totalMs += actual
    acc.baseTotalMs += base
    if (actual > acc.maxMs) acc.maxMs = actual
    acc.buckets[bucketIndexFor(actual)]++

    this.pushSample({
      screen,
      phase,
      actual_ms: Math.round(actual * 100) / 100,
      base_ms: Math.round(base * 100) / 100,
      route_pattern: sanitizeRoutePattern(routePath)
    })
  }

  private pushSample(sample: RenderSamplePayload): void {
    if (this.samples.length < MAX_SAMPLES) {
      this.samples.push(sample)
      return
    }
    let minIdx = 0
    for (let i = 1; i < this.samples.length; i++) {
      if (this.samples[i].actual_ms < this.samples[minIdx].actual_ms) minIdx = i
    }
    if (sample.actual_ms > this.samples[minIdx].actual_ms) {
      this.samples[minIdx] = sample
    }
  }

  hasData(): boolean {
    return this.windows.size > 0
  }

  takeBatch(
    sessionId: string,
    target: 'desktop' | 'web',
    appVersion: string
  ): RenderBatchPayload | null {
    if (this.windows.size === 0) return null
    const windows: RenderWindowPayload[] = Array.from(this.windows.values(), (w) => ({
      screen: w.screen,
      phase: w.phase,
      renders: w.renders,
      slow_renders: w.slowRenders,
      total_ms: Math.round(w.totalMs * 100) / 100,
      base_total_ms: Math.round(w.baseTotalMs * 100) / 100,
      max_ms: Math.round(w.maxMs * 100) / 100,
      buckets: w.buckets
    }))
    const samples = this.samples
    this.reset()
    return { session_id: sessionId, target, app_version: appVersion, windows, samples }
  }

  reset(): void {
    this.windows.clear()
    this.samples = []
  }
}

export const sharedRenderCollector = new RenderCollector()
