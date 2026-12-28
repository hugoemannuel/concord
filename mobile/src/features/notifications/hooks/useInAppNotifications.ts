import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import type { Message } from '../../chat/api/messages'
import { useAuthStore } from '../../auth/store/authStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import { presentInApp } from '../lib/expoPush'
import { inAppNotificationFor } from '../lib/inAppNotification'
import { channelDecision } from '../lib/channelDecision'
import { useNotificationPrefsStore } from '../store/notificationPrefsStore'
import { topicOfMessage } from '../../topics/lib/topicArrival'
import { roleIdsOf, useMyRolesStore, type MemberRolesPayload } from '../../servers/store/myRolesStore'

/** "Não perturbe" e os avisos desligados neste aparelho calam tudo, como o push. */
const canAlert = (status: ChosenStatus | undefined): boolean => status !== 'dnd' && useNotificationPrefsStore.getState().enabled

/** Com o app aberto o servidor não manda push: este hook avisa de DM e de menção que chegam fora da conversa aberta. */
export function useInAppNotifications(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const meId = useAuthStore((s) => s.user?.id)

  // Os meus cargos em cada servidor: é o que diz se uma menção de cargo é para mim. A sessão volta
  // (signedIn) antes de o usuário chegar (getMe), então a carga espera o id.
  useEffect(() => {
    if (signedIn && meId) void useMyRolesStore.getState().load()
  }, [signedIn, meId])

  useEffect(() => {
    if (!signedIn) return
    return onWsEvent((event) => {
      const me = useAuthStore.getState().user
      if (!me) return
      if (event.type === 'server:member:roles') {
        useMyRolesStore.getState().applyMemberRoles(me.id, event.payload as MemberRolesPayload)
        return
      }
      // Mensagem de tópico que não está aberto chega como topic:message, a quem participa ou foi marcado.
      if (event.type !== 'message:create' && event.type !== 'topic:message') return
      if (!canAlert(me.status)) return
      const payload = event.payload as { message?: Message; server_id?: string; age_restricted?: boolean }
      const myRoleIds = roleIdsOf(useMyRolesStore.getState(), me.id, payload.server_id)
      const topic = payload.message && topicOfMessage(payload.message)
      const n = inAppNotificationFor(payload, me, useActiveRoomStore.getState().active, myRoleIds, topic, friendNicknames())
      // Menção em canal silenciado (ou que ignora @all/cargos) não avisa: a mesma regra do push no servidor.
      const silenced = n && payload.message?.channel_id && !channelDecision(payload.message, payload.server_id, me, myRoleIds).notify
      if (n && !silenced) void presentInApp(n).catch(() => {})
    })
  }, [signedIn])
}
