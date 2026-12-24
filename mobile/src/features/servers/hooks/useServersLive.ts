import { useNavigationContainerRef, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { hasServerRoute } from '../lib/openRoutes'
import { handleServerEvent, removedMessage } from '../lib/serverEvents'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServersStore } from '../store/serversStore'

/** Perdeu o servidor (expulso, banido, saiu por outro aparelho ou foi apagado): some de todo lugar e, se foi tirado, avisa. */
function forgetServer(serverId: string, reason: string): void {
  const { servers, removeServer } = useServersStore.getState()
  const message = removedMessage(reason, servers.find((s) => s.id === serverId)?.name)
  removeServer(serverId)
  useServerMembersStore.getState().forget(serverId)
  useUnreadStore.getState().forgetServer(serverId)
  if (message) showToast(message, 'error')
}

/** Mantém servidores e membros em dia: edição, exclusão, expulsão, entrada, saída e apelido. */
export function useServersLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const router = useRouter()
  const navigation = useNavigationContainerRef()

  useEffect(() => {
    if (!signedIn) return
    const { upsertMember, patchMember, removeMember } = useServerMembersStore.getState()
    const onLost = (serverId: string, reason: string): void => {
      forgetServer(serverId, reason)
      // A tela dele não abre mais nada: volta ao início.
      if (hasServerRoute(navigation.current?.getRootState(), serverId)) router.dismissTo('/')
    }
    const deps = { replaceServer: useServersStore.getState().replaceServer, upsertMember, patchMember, removeMember, onLost }
    const offEvents = onWsEvent((event) => handleServerEvent(event, deps))
    // A expulsão pode ter acontecido com o app em segundo plano, sem conexão para ouvir.
    const offReconnect = onRealtimeReconnect(() => void useServersStore.getState().load())
    return () => {
      offEvents()
      offReconnect()
    }
  }, [signedIn, router, navigation])
}
