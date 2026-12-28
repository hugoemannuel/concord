import { emitWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { LOCAL_PURGE, type LocalPurge } from './purgeLocal'
import type { PurgeScope } from './purgeScope'

/** O alcance pedido agora, com o que o app sabe dos canais. */
export function localPurge(scope: PurgeScope, now = Date.now()): LocalPurge | null {
  const me = useAuthStore.getState().user?.id
  if (!me) return null
  const channels = Object.values(useServersStore.getState().channelsByServer).flat()
  const rooms = [...channels, ...Object.values(useTopicsStore.getState().byId)]
  return {
    scope,
    me,
    now,
    channelIds: rooms.filter((r) => r.server_id === scope.targetId).map((r) => r.id),
    systemChannelIds: channels.filter((c) => c.is_system).map((c) => c.id)
  }
}

/** Tira do chat aberto as minhas mensagens que entraram no alcance. */
export function removePurgedFromScreen(purge: LocalPurge | null): void {
  if (purge) emitWsEvent({ type: LOCAL_PURGE, payload: { purge } })
}
