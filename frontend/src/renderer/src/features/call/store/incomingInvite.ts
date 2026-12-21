import { useChatStore } from '../../chat/store/chatStore'
import { conversationTitle } from '../../chat/lib/conversations'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { useAuthStore } from '../../auth/store/authStore'
import { groupCallNotification, notifyDesktop } from '../../notifications/lib/notifications'
import type { InvitePayload } from '../lib/callWsPayloads'
import { callName, notifyDirectCall } from './callPeople'
import { useIncomingCallStore, type IncomingGroup } from './incomingCallStore'

// call:invite do WS: a DM ou o grupo que toca para mim.

/** O grupo como eu o vejo na lista (sem nome, os nomes das pessoas); fora dela, o que veio no convite. */
function invitedGroup(p: InvitePayload): IncomingGroup {
  const conv = useChatStore.getState().conversations.find((c) => c.id === p.conversation_id)
  const name = conv
    ? conversationTitle(conv, useAuthStore.getState().user?.id, friendNicknames())
    : p.conversation_name || 'Grupo'
  return { name, iconUrl: conv?.icon_url ?? p.conversation_icon_url ?? null }
}

/** Toca mesmo comigo em outra call (estilo Discord): atender troca de call. */
export function ringInvite(p: InvitePayload): void {
  const call = {
    callId: p.call_id,
    conversationId: p.conversation_id ?? null,
    initiator: p.initiator
  }
  if (p.type === 'dm') {
    notifyDirectCall(p.initiator)
    useIncomingCallStore.getState().ring(call)
    return
  }
  if (p.type !== 'group' || !p.conversation_id) return
  const group = invitedGroup(p)
  const caller = callName({ type: 'group', serverId: null }, p.initiator)
  notifyDesktop(groupCallNotification(group.name, caller, p.conversation_id))
  useIncomingCallStore.getState().ring({ ...call, group })
}
