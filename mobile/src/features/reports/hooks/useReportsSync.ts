import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useServerReportsStore } from '../store/serverReportsStore'

interface ServerReportsPayload {
  server_id?: string
}

function handle(event: { type: string; payload: unknown }): void {
  if (event.type !== 'server:reports') return
  const p = (event.payload ?? {}) as ServerReportsPayload
  if (!p.server_id) return
  const store = useServerReportsStore.getState()
  if (p.server_id in store.openCount) void store.loadCount(p.server_id).catch(() => {})
  if (p.server_id in store.byServer) {
    void store.load(p.server_id, store.activeFilter[p.server_id]).catch(() => {})
  }
}

/** Mantém a fila e a contagem de denúncias do servidor atualizadas em tempo real. */
export function useReportsSync(): void {
  useEffect(() => onWsEvent(handle), [])
}
