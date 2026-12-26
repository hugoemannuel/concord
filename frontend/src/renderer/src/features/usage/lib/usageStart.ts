import { useAuthStore } from '../../auth/store/authStore'
import { anonymousGuestLink, useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { shouldCollect } from '../../observability/lib/device/deviceState'
import { createSessionSwitch } from '../../observability/lib/device/sessionSwitch'
import { watchWindowActivity, windowFocused, windowVisible } from '../../observability/lib/device/windowSignal'
import { loadClientContext } from '../../observability/lib/telemetryContext'
import type { ClientContext } from '../../observability/lib/telemetryTypes'
import { postUsage } from '../api/usage'
import { setUsageSink } from './countUse'
import { watchSignals } from './signalWatcher'
import { UsageCounter, type UsageContext } from './usageCounter'
import { USAGE_SIGNALS } from './usageSignals'

// Cola da contagem de uso (docs/adr/0137) com a janela e os stores (só leitura).
// Parado, não há timer: tudo parte de a pessoa mexer no app.

/** Mexer no app: clique, toque, tecla ou rolagem com a janela em foco. */
const INPUTS = ['pointerdown', 'keydown', 'wheel'] as const

const DESKTOP: Record<string, string> = { Windows: 'windows', Linux: 'linux' }

/** null = sistema para o qual não há app. */
export function platformOf(ctx: Pick<ClientContext, 'target' | 'os'>): string | null {
  return ctx.target === 'web' ? 'web' : (DESKTOP[ctx.os] ?? null)
}

async function usageContext(): Promise<UsageContext | null> {
  const ctx = await loadClientContext()
  const platform = platformOf(ctx)
  return platform && ctx.app_version ? { platform, app_version: ctx.app_version } : null
}

function startCounting(): () => void {
  const counter = new UsageCounter({ now: Date.now, send: postUsage, context: usageContext })
  const signals = watchSignals(USAGE_SIGNALS, (feature) => counter.count(feature))
  const onInput = (): void => {
    if (windowFocused() && counter.touch()) signals.activeMinute(new Date().toDateString())
  }
  for (const type of INPUTS) window.addEventListener(type, onInput, { capture: true, passive: true })
  const offWindow = watchWindowActivity(() => {
    if (!windowVisible()) void counter.flush()
  })
  setUsageSink((feature) => counter.count(feature))
  return () => {
    setUsageSink(null)
    offWindow()
    for (const type of INPUTS) window.removeEventListener(type, onInput, { capture: true })
    signals.stop()
    counter.stop()
  }
}

/**
 * Liga com login de conta (visitante não conta) e desliga no logout. Chamar uma
 * vez, na abertura do app.
 */
export function startUsage(): void {
  const toggle = createSessionSwitch(startCounting)
  const sync = (): void =>
    toggle(shouldCollect(useAuthStore.getState().accessToken, anonymousGuestLink(useGuestSessionStore.getState())))
  useAuthStore.subscribe(sync)
  useGuestSessionStore.subscribe(sync)
  sync()
}
