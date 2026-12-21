import { useNavigationContainerRef, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { prepareReminderTap } from '../../agenda/lib/openReminder'
import { useAuthStore } from '../../auth/store/authStore'
import { getActiveDmCall, listGroupCalls } from '../../call/api/calls'
import { handleCallInviteTap } from '../../call/lib/callInviteTap'
import { handleGroupCallTap, isGroupCallNotification } from '../../call/lib/groupCallTap'
import { findServerChannel, isTopicNotification, openTopicFromNotification, roomOfRoute } from '../../topics/lib/openFromNotification'
import { onNotificationTap, onQuickReply, takeLaunchTap } from '../lib/expoPush'
import { routeForNotification } from '../lib/notificationRoute'
import { sendQuickReply } from '../lib/quickReplySend'

/** Toque na notificação abre a tela certa, inclusive quando foi ele que abriu o app; o Responder envia sem abrir. */
export function useNotificationTap(): void {
  const router = useRouter()
  const navigation = useNavigationContainerRef()
  const signedIn = useAuthStore((s) => s.status === 'signedIn')

  useEffect(() => {
    if (!signedIn) return
    const open = (data: Record<string, unknown> | undefined): void => {
      if (data?.type === 'call_invite') return void handleCallInviteTap(data, { getActiveDmCall })
      // Um grupo ligando: abre a conversa (abaixo) e, se ainda toca, a tela de atender por cima.
      if (data && isGroupCallNotification(data)) void handleGroupCallTap(data, { listGroupCalls, meId: () => useAuthStore.getState().user?.id })
      prepareReminderTap(data)
      if (data && isTopicNotification(data)) {
        return void openTopicFromNotification(data, { push: (route) => router.push(route as never), front: () => roomOfRoute(navigation.current?.getCurrentRoute()), findChannel: findServerChannel })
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
  }, [signedIn, router, navigation])
}
