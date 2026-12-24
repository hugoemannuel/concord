import { onWsEvent } from '../../../shared/api/ws'
import { useMyPluginsStore } from '../store/myPluginsStore'
import { usePluginsStore } from '../store/pluginsStore'

/**
 * plugins:changed (instalar, desinstalar, versão nova, revisar ou o meu
 * liga/desliga em outro aparelho): recarrega a lista, mas só dos servidores já
 * carregados. plugins:reviewed: o time decidiu sobre um plugin meu.
 */
export function startPluginsEvents(): () => void {
  return onWsEvent((event) => {
    if (event.type === 'plugins:reviewed' && useMyPluginsStore.getState().plugins) {
      void useMyPluginsStore.getState().load()
    }
    if (event.type !== 'plugins:changed') return
    const serverId = (event.payload as { server_id?: string } | null)?.server_id
    const { byServer, load } = usePluginsStore.getState()
    if (serverId && serverId in byServer) void load(serverId)
  })
}
