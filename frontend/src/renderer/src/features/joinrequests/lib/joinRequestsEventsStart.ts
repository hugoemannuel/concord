import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useJoinRequestsStore } from '../store/joinRequestsStore'
import { usePendingCountsStore } from '../store/pendingCountsStore'

interface Payload {
  server_id?: string
  approved?: boolean
}

/** Aceitaram meu pedido: o servidor entra na lista e chega o aviso. */
async function onApproved(serverId: string): Promise<void> {
  await useServerStore.getState().fetchServers()
  const name = useServerStore.getState().servers.find((s) => s.id === serverId)?.name
  if (name) showToast.success(`Você entrou em ${name}!`)
}

/**
 * server:join_requests (a lista da administração mudou) relê a contagem dos selos e
 * a lista dos servidores já abertos; join_request:resolved avisa quem pediu.
 */
export function startJoinRequestsEvents(): () => void {
  return onWsEvent((event) => {
    const p = (event.payload ?? {}) as Payload
    if (!p.server_id) return
    if (event.type === 'server:join_requests') {
      void usePendingCountsStore.getState().load()
      const { pending, load } = useJoinRequestsStore.getState()
      if (p.server_id in pending) void load(p.server_id).catch(() => {})
    } else if (event.type === 'join_request:resolved' && p.approved) {
      void onApproved(p.server_id)
    }
  })
}
