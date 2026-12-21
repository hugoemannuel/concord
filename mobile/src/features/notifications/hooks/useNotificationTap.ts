import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { getActiveDmCall } from '../../call/api/calls'
import { handleCallInviteTap } from '../../call/lib/callInviteTap'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { findServerChannel, isTopicNotification, openTopicFromNotification } from '../../topics/lib/openFromNotification'
import { onNotificationTap, onQuickReply, takeLaunchTap } from '../lib/expoPush'
import { routeForNotification } from '../lib/notificationRoute'
import { sendQuickReply } from '../lib/quickReplySend'

/** Toque na notificação abre a tela certa, inclusive quando foi ele que abriu o app; o Responder envia sem abrir. */
export function useNotificationTap(): void {
  const router = useRouter()
  const signedIn = useAuthStore((s) => s.status === 'signedIn')

  useEffect(() => {
    if (!signedIn) return
    const open = (data: Record<string, unknown> | undefined): void => {
      if (data?.type === 'call_invite') return void handleCallInviteTap(data, { getActiveDmCall })
      if (data && isTopicNotification(data)) {
        return void openTopicFromNotification(data, { push: (route) => router.push(route as never), active: () => useActiveRoomStore.getState().active, findChannel: findServerChannel })
      }
      const route = routeForNotification(data)
      if (route) router.push(route as never)
    }
    void takeLaunchTap().then(open)
    const stopTap = onNotificationTap(open)
    const stopReply = onQuickReply((input) => void sendQuickReply(input))
    return () => {
      stopTap()
      stopReply()
    }
  }, [signedIn, router])
}
