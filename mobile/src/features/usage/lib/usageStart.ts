import Constants from 'expo-constants'
import { AppState } from 'react-native'
import { postUsage } from '../api/usage'
import { watchSignals } from './signalWatcher'
import { UsageCounter } from './usageCounter'
import { USAGE_SIGNALS } from './usageSignals'

// Cola da contagem de uso (docs/adr/0137) com a tela e os stores (só leitura). Parado ou em segundo plano não há
// timer: tudo parte de a pessoa tocar no app.

let onTouch: (() => void) | null = null

/** A pessoa tocou no app (raiz das telas). Sem conta logada, não faz nada. */
export const touchedApp = (): void => onTouch?.()

/** Liga a contagem com a conta logada; devolve o "desligar" (logout). */
export function startUsage(): () => void {
  const version = Constants.expoConfig?.version ?? ''
  const counter = new UsageCounter({
    now: Date.now,
    send: postUsage,
    context: async () => (version ? { platform: 'android', app_version: version } : null)
  })
  const signals = watchSignals(USAGE_SIGNALS, (feature) => counter.count(feature))
  onTouch = () => {
    if (counter.touch()) signals.activeMinute(new Date().toDateString())
  }
  const appState = AppState.addEventListener('change', (state) => {
    if (state !== 'active') void counter.flush()
  })
  return () => {
    onTouch = null
    appState.remove()
    signals.stop()
    counter.stop()
  }
}
