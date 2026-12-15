import { onWsEvent } from '../../../shared/api/ws'
import { useSalinhaReportsStore } from '../store/salinhaReportsStore'
import { useServerReportsStore } from '../store/serverReportsStore'

interface ServerReportsPayload {
  server_id?: string
}

/** Mantém as filas e contagens de denúncias atualizadas em tempo real. */
export function startReportsEvents(): () => void {
  return onWsEvent((event) => {
    if (event.type === 'server:reports') {
      const p = (event.payload ?? {}) as ServerReportsPayload
      if (!p.server_id) return
      const store = useServerReportsStore.getState()
      if (p.server_id in store.openCount) void store.loadCount(p.server_id).catch(() => {})
      if (p.server_id in store.byServer) {
        void store.load(p.server_id, store.activeFilter[p.server_id]).catch(() => {})
      }
    } else if (event.type === 'salinha:reports') {
      const store = useSalinhaReportsStore.getState()
      void store.loadSummary()
      if (store.reports !== null) void store.load(store.activeFilter).catch(() => {})
    }
  })
}
