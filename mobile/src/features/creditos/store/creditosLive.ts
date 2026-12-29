import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useCreditosStore } from './creditosStore'
import { usePendentesStore } from './pendentesStore'
import { usePresenteStore } from './presenteStore'
import { usePresentesStore } from './presentesStore'
import { useRecargaStore } from './recargaStore'

/** Um aviso do servidor: saldo, recarga e presente (cada store cuida do seu). */
export function handleCreditosEvent(e: WsEvent): void {
  useCreditosStore.getState().handleWsEvent(e)
  useRecargaStore.getState().handleWsEvent(e)
  usePresentesStore.getState().handleWsEvent(e)
}

const loadAll = (): void => {
  void useCreditosStore.getState().load()
  void usePresentesStore.getState().load()
}

/**
 * Com a sessão aberta: carrega o saldo e os presentes não vistos (de novo quando a conexão volta de uma queda,
 * que pode ter perdido um aviso) e ouve os avisos. Devolve o "desligar".
 */
export function startCreditos(): () => void {
  loadAll()
  const offEvents = onWsEvent(handleCreditosEvent)
  const offReconnect = onRealtimeReconnect(loadAll)
  return () => {
    offEvents()
    offReconnect()
  }
}

/** Ao sair da conta: o saldo, a compra aberta e os presentes são da conta. */
export function resetCreditos(): void {
  useCreditosStore.getState().reset()
  useRecargaStore.getState().reset()
  usePresentesStore.getState().reset()
  usePresenteStore.getState().hide()
  usePendentesStore.getState().dismiss()
}
