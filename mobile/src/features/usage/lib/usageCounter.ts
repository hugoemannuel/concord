// Cópia adaptada de frontend/src/renderer/src/features/usage/lib/usageCounter.ts: mudou lá, mude aqui.
import type { AppFeature } from './usageFeatures'

/** Um envio (backend: internal/usageobs, POST /obs/usage). Só contagem. */
export interface UsageReport {
  platform: string
  app_version: string
  /** Minutos em que a pessoa mexeu no app. */
  minutes: number
  /** Há quantos segundos foi o último uso deste envio. */
  age_s: number
  uses: Partial<Record<AppFeature, number>>
}

export type UsageContext = Pick<UsageReport, 'platform' | 'app_version'>

export interface UsageCounterDeps {
  now: () => number
  send: (report: UsageReport) => Promise<void>
  /** null = plataforma que a gente não conta. */
  context: () => Promise<UsageContext | null>
}

export const MINUTE_MS = 60_000
/** O primeiro envio sai logo, para uma visita curta também contar. */
export const FIRST_SEND_MS = 30_000
export const SEND_EVERY_MS = 5 * MINUTE_MS

/** Recusado (4xx, menos o 429): mandar de novo daria a mesma recusa. */
function rejected(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status
  return typeof status === 'number' && status >= 400 && status < 500 && status !== 429
}

/**
 * Junta os usos em memória e manda em lote. Sem uso, não há timer nem pedido;
 * qualquer falha é silenciosa e fica para o próximo envio.
 */
export class UsageCounter {
  private uses = new Map<AppFeature, number>()
  private minutes = 0
  private lastMinute = Number.NEGATIVE_INFINITY
  private lastUse = 0
  private delay = FIRST_SEND_MS
  private timer: ReturnType<typeof setTimeout> | null = null
  private sending = false
  private stopped = false

  constructor(private readonly deps: UsageCounterDeps) {}

  count(feature: AppFeature): void {
    if (this.stopped) return
    this.uses.set(feature, (this.uses.get(feature) ?? 0) + 1)
    this.used()
  }

  /** A pessoa mexeu no app. true = começou um minuto novo de uso. */
  touch(): boolean {
    const now = this.deps.now()
    if (this.stopped || now - this.lastMinute < MINUTE_MS) return false
    this.lastMinute = now
    this.minutes += 1
    this.used()
    return true
  }

  async flush(): Promise<void> {
    this.disarm()
    if (this.sending || !this.pending()) return
    this.sending = true
    const uses = this.uses
    const minutes = this.minutes
    this.uses = new Map()
    this.minutes = 0
    try {
      await this.post(uses, minutes)
    } catch (err) {
      if (!rejected(err)) this.putBack(uses, minutes)
    } finally {
      this.sending = false
      if (this.pending()) this.arm()
    }
  }

  /** Saiu da conta: descarta o que falta. */
  stop(): void {
    this.stopped = true
    this.disarm()
    this.uses.clear()
    this.minutes = 0
  }

  private async post(uses: Map<AppFeature, number>, minutes: number): Promise<void> {
    const context = await this.deps.context()
    if (!context || this.stopped) return
    const age = Math.max(0, Math.round((this.deps.now() - this.lastUse) / 1000))
    await this.deps.send({ ...context, minutes, age_s: age, uses: Object.fromEntries(uses) })
  }

  private putBack(uses: Map<AppFeature, number>, minutes: number): void {
    if (this.stopped) return
    for (const [feature, times] of uses) this.uses.set(feature, (this.uses.get(feature) ?? 0) + times)
    this.minutes += minutes
  }

  private pending(): boolean {
    return this.uses.size > 0 || this.minutes > 0
  }

  private used(): void {
    this.lastUse = this.deps.now()
    this.arm()
  }

  private arm(): void {
    if (this.timer !== null) return
    this.timer = setTimeout(() => void this.flush(), this.delay)
    this.delay = SEND_EVERY_MS
  }

  private disarm(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }
}
