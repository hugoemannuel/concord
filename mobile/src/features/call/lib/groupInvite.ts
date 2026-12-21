import { useAuthStore } from '../../auth/store/authStore'
import { conversationTitle } from '../../chat/lib/conversationList'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import type { CallUser, InvitePayload } from './callTypes'

interface GroupRing {
  callId: string
  conversationId: string
  initiator: CallUser
  /** O que veio no convite ou no push; vale se a conversa ainda não está na lista. */
  name?: string
  iconUrl?: string | null
}

/** Abre a tela de atender com o grupo como eu o vejo na lista (sem nome, os nomes das pessoas). */
export function ringGroup({ callId, conversationId, initiator, name, iconUrl }: GroupRing): void {
  const summary = useConversationsStore.getState().conversations.find((c) => c.id === conversationId)
  const title = summary ? conversationTitle(summary, useAuthStore.getState().user?.id, friendNicknames()) : name
  useIncomingCallStore.getState().ring({
    callId,
    conversationId,
    initiator,
    group: { name: title || 'Grupo', iconUrl: summary?.icon_url ?? iconUrl ?? null }
  })
}

/** call:invite de um grupo, com o app aberto. */
export function ringGroupInvite(p: InvitePayload): void {
  if (!p.conversation_id) return
  ringGroup({ callId: p.call_id, conversationId: p.conversation_id, initiator: p.initiator, name: p.conversation_name, iconUrl: p.conversation_icon_url })
}
