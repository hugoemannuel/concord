import { createListeners } from '../lib/listeners'
import { useConnectionStore } from '../store/connectionStore'
import { session } from './session'
import { WsClient } from './ws'

const resync = createListeners()

/**
 * O aviso único de "ressincronizar": a conexão abriu e o que está na tela pode estar velho ou nem ter carregado.
 * Vale na volta de uma queda, na volta do segundo plano e na primeira abertura que só veio depois de falhar (o app
 * abriu sem internet). Na abertura normal não avisa: as cargas de cada tela acabaram de sair, e repetir seria pedir
 * tudo em dobro. Quem mostra dados ao vivo refaz a busca aqui.
 */
export function onRealtimeReconnect(listener: () => void): () => void {
  return resync.add(listener)
}

const opened = createListeners()

/** Avisa a cada abertura da conexão, a primeira inclusive (a presença na chamada precisa de todas). */
export function onRealtimeOpen(listener: () => void): () => void {
  return opened.add(listener)
}

const { wsEvent } = useConnectionStore.getState()

/**
 * Conexão única do app com o servidor em tempo real. As features não tratam
 * eventos aqui: se inscrevem com `onWsEvent` (ws.ts).
 */
export const realtime = new WsClient({
  getToken: () => session().tokens().accessToken,
  getUserId: () => session().userId(),
  onEvent: () => {},
  onWanted: (wanted) => wsEvent({ type: wanted ? 'connect' : 'stop' }),
  onLost: (info) => wsEvent({ type: 'lost', ...info }),
  onOpen: (missed) => {
    wsEvent({ type: 'open' })
    opened.emit()
    if (missed) resync.emit()
  }
})
