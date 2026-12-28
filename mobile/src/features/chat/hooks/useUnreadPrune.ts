import { useEffect } from 'react'
import { useServersStore } from '../../servers/store/serversStore'
import type { Channel } from '../../servers/api/channels'
import type { Server } from '../../servers/api/servers'
import { useSeenUntilStore } from '../store/seenUntilStore'
import { useUnreadStore } from '../store/unreadStore'

/** Servidor que não é mais meu (saí, fui tirado, inclusive com o app fechado): nem não lida, nem de onde contar se eu voltar. */
function dropLeftServers(servers: Server[]): void {
  const mine = new Set(servers.map((s) => s.id))
  const { byServer, mentionsByServer, forgetServer } = useUnreadStore.getState()
  new Set([...Object.keys(byServer), ...Object.keys(mentionsByServer)]).forEach((id) => !mine.has(id) && forgetServer(id))
  Object.keys(useSeenUntilStore.getState().byServer).forEach((id) => !mine.has(id) && useSeenUntilStore.getState().forget(id))
}

/** Canal apagado, ou que virou privado: ninguém mais o abre para apagar a bolinha, e o servidor ficaria aceso. */
function dropGoneChannels(serverId: string, before: Channel[] = [], now: Channel[] = []): void {
  const left = new Set(now.map((c) => c.id))
  before.forEach((c) => !left.has(c.id) && useUnreadStore.getState().clearChannel(c.id, serverId))
}

/** Tira das não lidas o que a pessoa não tem mais como abrir. */
export function useUnreadPrune(signedIn: boolean): void {
  useEffect(() => {
    if (!signedIn) return
    return useServersStore.subscribe((now, before) => {
      if (now.status === 'ready' && now.servers !== before.servers) dropLeftServers(now.servers)
      if (now.channelsByServer === before.channelsByServer) return
      Object.entries(now.channelsByServer).forEach(([id, channels]) => {
        if (channels !== before.channelsByServer[id]) dropGoneChannels(id, before.channelsByServer[id], channels)
      })
    })
  }, [signedIn])
}
