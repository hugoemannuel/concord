import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useServersStore } from '../../servers/store/serversStore'
import { usePendingCountsStore } from '../store/pendingCountsStore'
import { useJoinRequestsStore } from '../store/joinRequestsStore'

interface Payload {
  server_id?: string
  approved?: boolean
}

/** Aceitaram meu pedido: o servidor entra na lista e chega o aviso. */
async function onApproved(serverId: string): Promise<void> {
  await useServersStore.getState().load()
  const name = useServersStore.getState().servers.find((s) => s.id === serverId)?.name
  if (name) showToast(`Você entrou em ${name}!`)
}

function handle(event: { type: string; payload: unknown }): void {
  const p = (event.payload ?? {}) as Payload
  if (!p.server_id) return
  if (event.type === 'server:join_requests') {
    void usePendingCountsStore.getState().load()
    const { pending, load } = useJoinRequestsStore.getState()
    if (p.server_id in pending) void load(p.server_id).catch(() => {})
  } else if (event.type === 'server:permissions:invalidate') {
    void usePendingCountsStore.getState().load()
  } else if (event.type === 'join_request:resolved' && p.approved) {
    void onApproved(p.server_id)
  }
}

/**
 * Cópia adaptada do desktop (lib/joinRequestsEventsStart.ts): server:join_requests relê
 * a contagem dos selos e a lista dos servidores já abertos; join_request:resolved avisa quem pediu.
 */
export function useJoinRequestsSync(): void {
  useEffect(() => {
    const loadCounts = (): void => void usePendingCountsStore.getState().load()
    loadCounts()
    const offEvents = onWsEvent(handle)
    const offReconnect = onRealtimeReconnect(loadCounts)
    return () => {
      offEvents()
      offReconnect()
    }
  }, [])
}
