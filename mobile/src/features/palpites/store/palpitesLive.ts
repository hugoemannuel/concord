// Porte do desktop (frontend/src/renderer/src/features/palpites/store/palpitesCall.ts, palpitesReconnect.ts e hooks/usePalpiteEvents.ts).
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { announceOpened } from './palpitesAviso'
import { usePalpitesStore } from './palpitesStore'

/** Um evento do servidor: primeiro o aviso do palpite que acabou de abrir ("novo" é o que o store ainda não guardou), depois o store. */
export function onPalpiteEvent(e: WsEvent): void {
  if (!usePalpitesStore.getState().enabled) return
  announceOpened(e)
  usePalpitesStore.getState().handleWsEvent(e)
}

/**
 * Carrega os palpites da chamada em que a pessoa está, só se ela vê os palpites (a prévia do time). Devolve o
 * "esquecer" da chamada, para quando ela acaba ou a pessoa sai.
 */
export function followCall(callId: string | null, enabled: boolean): (() => void) | undefined {
  if (!enabled || !callId) return undefined
  void usePalpitesStore.getState().load(callId)
  return () => usePalpitesStore.getState().forgetCall(callId)
}

/**
 * A conexão voltou depois de uma queda: os avisos da queda se perderam. Relê o saldo (que também diz se a
 * pessoa vê os palpites) e, se vê, a lista da chamada em que está.
 */
async function relearn(): Promise<void> {
  await usePalpitesStore.getState().loadPoints()
  const { callId } = useCallSessionStore.getState()
  const store = usePalpitesStore.getState()
  if (callId && store.enabled) void store.load(callId)
}

/** Com a sessão aberta: aprende se a pessoa vê os palpites e ouve os avisos. Devolve o "desligar". */
export function startPalpites(): () => void {
  void usePalpitesStore.getState().loadPoints()
  const offEvents = onWsEvent(onPalpiteEvent)
  const offReconnect = onRealtimeReconnect(() => void relearn())
  return () => {
    offEvents()
    offReconnect()
  }
}
