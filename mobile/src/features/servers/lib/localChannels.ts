import { useServersStore } from '../store/serversStore'

/** Canal apagado: já sai da lista, sem esperar a busca. */
export function dropChannel(serverId: string, channelId: string): void {
  useServersStore.setState((s) => {
    const channels = s.channelsByServer[serverId]
    return channels ? { channelsByServer: { ...s.channelsByServer, [serverId]: channels.filter((c) => c.id !== channelId) } } : s
  })
}
