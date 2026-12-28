// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/markServerRead.ts): as não lidas ficam em outro store.
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { useServersStore } from '../store/serversStore'

/** "Marcar como lido": zera o servidor, cada canal e cada tópico dele. Só o app guarda isso. */
export function markServerRead(serverId: string): void {
  const channels = (useServersStore.getState().channelsByServer[serverId] ?? []).map((c) => c.id)
  const topics = Object.values(useTopicsStore.getState().byId).filter((t) => t.server_id === serverId)
  const { clearChannel, forgetServer } = useUnreadStore.getState()
  for (const id of [...channels, ...topics.map((t) => t.id)]) clearChannel(id, serverId)
  forgetServer(serverId)
}
