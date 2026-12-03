import { useConnectionStore } from '../../../shared/store/connectionStore'
import { usePalpitesStore } from './palpitesStore'

/**
 * O WebSocket voltou depois de uma queda: os palpite:update e palpite:pontos
 * da queda se perderam. Relê o saldo (que também diz se a pessoa vê os
 * palpites, a prévia do time) e, se vê, a lista da call em que está. Mesmo
 * molde do useServerCallsLoad (fase 'open' do connectionStore). Devolve o
 * "desligar".
 */
export function reloadOnReconnect(callId: () => string | null): () => void {
  return useConnectionStore.subscribe((state, prev) => {
    if (state.ws.phase !== 'open' || prev.ws.phase === 'open') return
    void relearn(callId())
  })
}

async function relearn(callId: string | null): Promise<void> {
  await usePalpitesStore.getState().loadPoints()
  const store = usePalpitesStore.getState()
  if (callId && store.enabled) void store.load(callId)
}
