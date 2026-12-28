import { useServersStore } from '../store/serversStore'

const without = <T>(map: Record<string, T>, key: string): Record<string, T> => Object.fromEntries(Object.entries(map).filter(([k]) => k !== key))

/** Canal apagado: já sai da lista, sem esperar a busca. */
export function dropChannel(serverId: string, channelId: string): void {
  useServersStore.setState((s) => {
    const channels = s.channelsByServer[serverId]
    return channels ? { channelsByServer: { ...s.channelsByServer, [serverId]: channels.filter((c) => c.id !== channelId) } } : s
  })
}

/** Esquece os canais de um servidor: quando ele abrir, são buscados de novo. */
export function forgetChannels(serverId: string): void {
  useServersStore.setState((s) => ({ channelsByServer: without(s.channelsByServer, serverId), channelsError: without(s.channelsError, serverId) }))
}
