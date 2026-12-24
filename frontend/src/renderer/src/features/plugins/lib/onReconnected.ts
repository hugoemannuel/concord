import { useConnectionStore } from '../../../shared/store/connectionStore'

/** Chama `fn` cada vez que o chat volta de uma queda; devolve o "desligar". */
export function onReconnected(fn: () => void): () => void {
  return useConnectionStore.subscribe((now, before) => {
    if (now.ws.reconnectedAt !== null && now.ws.reconnectedAt !== before.ws.reconnectedAt) fn()
  })
}
