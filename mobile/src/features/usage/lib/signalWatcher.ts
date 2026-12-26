// Cópia adaptada de frontend/src/renderer/src/features/usage/lib/signalWatcher.ts: mudou lá, mude aqui.
import type { AppFeature } from './usageFeatures'
import type { UsageSignal } from './usageSignals'

export interface SignalWatcher {
  /** A pessoa mexeu no app: conta os estados ligados que ainda não contaram no dia. */
  activeMinute: (day: string) => void
  stop: () => void
}

/** Conta quando a função passa de desligada para ligada. */
function watchAct(signal: UsageSignal, count: (feature: AppFeature) => void): (() => void)[] {
  let was = false
  const check = (): void => {
    const on = signal.on()
    if (on && !was) count(signal.feature)
    was = on
  }
  check()
  return signal.stores.map((store) => store.subscribe(check))
}

/** Guarda que o estado esteve ligado até a pessoa voltar a mexer no app. */
function watchState(signal: UsageSignal, count: (feature: AppFeature) => void): { offs: (() => void)[]; active: (day: string) => void } {
  let seen = signal.on()
  let countedOn = ''
  const check = (): void => {
    seen ||= signal.on()
  }
  return {
    offs: signal.stores.map((store) => store.subscribe(check)),
    active: (day) => {
      if (day === countedOn) return
      check()
      if (!seen) return
      countedOn = day
      count(signal.feature)
      seen = false
    }
  }
}

export function watchSignals(signals: UsageSignal[], count: (feature: AppFeature) => void): SignalWatcher {
  const offs = signals.filter((s) => s.kind === 'ato').flatMap((s) => watchAct(s, count))
  const states = signals.filter((s) => s.kind === 'estado').map((s) => watchState(s, count))
  return {
    activeMinute: (day) => states.forEach((s) => s.active(day)),
    stop: () => [...offs, ...states.flatMap((s) => s.offs)].forEach((off) => off())
  }
}
