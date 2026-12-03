import { usePalpitesStore } from './palpitesStore'

/**
 * Carrega os palpites da call em que a pessoa está, só se ela vê os
 * palpites (logada e com enabled da prévia do time). Devolve o "esquecer"
 * da call, para quando ela acaba ou a pessoa sai.
 */
export function followCall(callId: string | null, active: boolean): (() => void) | undefined {
  if (!active || !callId) return undefined
  void usePalpitesStore.getState().load(callId)
  return () => usePalpitesStore.getState().forgetCall(callId)
}
