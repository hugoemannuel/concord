import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useCallStore } from '../../call/store/callStore'
import { useDraftStore } from '../../chat/store/draftStore'
import { useSearchStore } from '../../chat/store/searchStore'
import { useJoinRequestsStore } from '../../joinrequests/store/joinRequestsStore'
import { usePendingCountsStore } from '../../joinrequests/store/pendingCountsStore'
import { useOfficialServerStore } from '../../oficial/store/officialServerStore'
import { resetPlugins } from '../../plugins/store/resetPlugins'

/**
 * O que não pode passar de uma conta para a próxima: a chamada (microfone e
 * LiveKit), a busca de mensagens, os rascunhos, os plugins, as janelas de chegada
 * aos servidores e os pedidos de entrada (responder pela conta errada). Roda ao sair da conta e também quando a sessão se perde (refresh do token falhou). A chamada vai
 * primeiro: o aviso de saída (call:leave) ainda precisa do WebSocket aberto.
 */
export function endSessionState(): void {
  useCallStore.getState().endCall()
  useSearchStore.getState().close()
  useDraftStore.getState().clear()
  resetPlugins()
  useBoasVindasStore.getState().reset()
  useOfficialServerStore.getState().reset()
  usePendingCountsStore.getState().reset()
  useJoinRequestsStore.getState().reset()
}
