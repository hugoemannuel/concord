// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/pluginsEventsStart.ts): a volta da conexão vem do realtime do app.
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useMyPluginsStore } from '../store/myPluginsStore'
import { usePluginsStore } from '../store/pluginsStore'

/**
 * plugins:changed (instalar, desinstalar, versão nova, revisar ou o meu
 * liga/desliga em outro aparelho): recarrega a lista, mas só dos servidores já
 * carregados. plugins:reviewed: o time decidiu sobre um plugin meu. Voltando de uma
 * queda, relê tudo: um plugin tirado do ar nesse meio-tempo tem de fechar.
 */
export function startPluginsEvents(): () => void {
  const stopReconnect = onRealtimeReconnect(() => {
    const { byServer, load } = usePluginsStore.getState()
    for (const id of Object.keys(byServer)) void load(id).catch(() => undefined)
  })
  const stopEvents = onWsEvent((event) => {
    if (event.type === 'plugins:reviewed' && useMyPluginsStore.getState().plugins) {
      void useMyPluginsStore.getState().load()
    }
    if (event.type !== 'plugins:changed') return
    const serverId = (event.payload as { server_id?: string } | null)?.server_id
    const { byServer, load } = usePluginsStore.getState()
    if (serverId && serverId in byServer) void load(serverId)
  })
  return () => {
    stopEvents()
    stopReconnect()
  }
}
