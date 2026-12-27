import { useAuthStore } from '../../auth/store/authStore'
import { anonymousGuestLink, useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { IS_WEB } from '../../../shared/lib/config'
import { postRenderBatch } from '../api/renderTelemetry'
import { sharedRenderCollector } from './renderCollector'

const FLUSH_INTERVAL_MS = 2 * 60 * 1000

const isCollecting = (): boolean =>
  useAuthStore.getState().accessToken !== null &&
  anonymousGuestLink(useGuestSessionStore.getState()) === null

let active = false
let stopFn: (() => void) | null = null

function startSession(): () => void {
  const sessionId = crypto.randomUUID()
  const target: 'desktop' | 'web' = IS_WEB ? 'web' : 'desktop'
  const appVersion = String(import.meta.env.VITE_APP_VERSION ?? '')

  const flush = (): void => {
    const batch = sharedRenderCollector.takeBatch(sessionId, target, appVersion)
    if (batch) void postRenderBatch(batch)
  }

  const timer = setInterval(flush, FLUSH_INTERVAL_MS)
  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') flush()
  }
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    sharedRenderCollector.reset()
  }
}

/** Liga o envio de métricas de render React quando há conta autenticada. */
export function startRenderTelemetry(): void {
  const sync = (): void => {
    const want = isCollecting()
    if (want === active) return
    active = want
    if (want) {
      stopFn = startSession()
    } else {
      stopFn?.()
      stopFn = null
    }
  }
  useAuthStore.subscribe(sync)
  useGuestSessionStore.subscribe(sync)
  sync()
}

export function isRenderTelemetryActive(): boolean {
  return active
}
