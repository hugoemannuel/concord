import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../store/friendsStore'
import { usePresenceLive } from './usePresenceLive'

interface FriendUser {
  username: string
  display_name: string
}

const isFriendEvent = (type: string): boolean => type.startsWith('friend:') || type.startsWith('relationship:')

/** Recusa, cancelamento, remoção e bloqueio só atualizam as listas, como no desktop. */
const NOTICES: Record<string, (user: FriendUser) => string> = {
  'friend:request': (u) => `${u.display_name} (@${u.username}) te enviou um pedido de amizade`,
  'friend:request:accepted': (u) => `${u.display_name} aceitou seu pedido de amizade`
}

/**
 * Mantém as listas de amigos em dia com o app logado (o número de pedidos aparece fora da tela de Amigos):
 * carrega ao entrar e recarrega nos eventos de amizade (o servidor não diz qual lista mudou) e ao reconectar.
 */
export function useFriendsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  usePresenceLive(signedIn)
  useEffect(() => {
    if (!signedIn) return
    const load = (): void => void useFriendsStore.getState().load()
    load()
    const offEvents = onWsEvent((event) => {
      if (!isFriendEvent(event.type)) return
      load()
      const user = (event.payload as { user?: FriendUser } | null)?.user
      const notice = user && NOTICES[event.type]?.(user)
      if (notice) showToast(notice)
    })
    const offReconnect = onRealtimeReconnect(load)
    return () => {
      offEvents()
      offReconnect()
    }
  }, [signedIn])
}
