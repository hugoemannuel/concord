import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useSalinhaReportsStore } from '../store/salinhaReportsStore'
import { useServerReportsStore } from '../store/serverReportsStore'

interface ServerReportsPayload {
  server_id?: string
}

/** A fila da equipe da Salinha (só o time recebe este evento). */
function salinhaChanged(): void {
  const store = useSalinhaReportsStore.getState()
  void store.loadSummary()
  if (store.reports !== null) void store.load(store.activeFilter).catch(() => {})
}

function serverChanged(payload: unknown): void {
  const p = (payload ?? {}) as ServerReportsPayload
  if (!p.server_id) return
  const store = useServerReportsStore.getState()
  if (p.server_id in store.openCount) void store.loadCount(p.server_id).catch(() => {})
  if (p.server_id in store.byServer) {
    void store.load(p.server_id, store.activeFilter[p.server_id]).catch(() => {})
  }
}

function handle(event: { type: string; payload: unknown }): void {
  if (event.type === 'server:reports') serverChanged(event.payload)
  else if (event.type === 'salinha:reports') salinhaChanged()
}

/** Mantém as filas e as contagens de denúncias (dos servidores e da Salinha) atualizadas em tempo real. */
export function useReportsSync(): void {
  useEffect(() => onWsEvent(handle), [])
}
