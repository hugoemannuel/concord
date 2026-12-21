import { onWsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useAuthStore } from '../../auth/store/authStore'
import { listGroupCalls } from '../api/groupCalls'
import { useGroupCallStore } from '../store/groupCallStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { createGroupCallTracker, type GroupCallEventDeps } from './groupCallEvents'

const liveDeps: GroupCallEventDeps = {
  meId: () => useAuthStore.getState().user?.id,
  list: listGroupCalls,
  apply: (payload) => useGroupCallStore.getState().apply(payload),
  replaceAll: (list) => useGroupCallStore.getState().replaceAll(list),
  calls: () => useGroupCallStore.getState().calls,
  ringingGroupCallId: () => {
    const call = useIncomingCallStore.getState().call
    return call?.group ? call.callId : null
  },
  stopRinging: () => useIncomingCallStore.getState().clear()
}

/**
 * Acompanha as chamadas em andamento nos meus grupos: a lista a cada conexão do WS e os
 * call:group entre elas. Chamado uma vez na entrada do app; devolve o "desligar".
 */
export function startGroupCalls(): () => void {
  const tracker = createGroupCallTracker(liveDeps)
  const offEvents = onWsEvent(tracker.handle)
  const offConnection = useConnectionStore.subscribe((state, prev) => {
    if (state.ws.phase === 'open' && prev.ws.phase !== 'open') void tracker.reload()
  })
  return () => {
    offEvents()
    offConnection()
  }
}
