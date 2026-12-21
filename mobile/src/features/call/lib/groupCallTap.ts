import { useCallNoticeStore } from '../store/callNoticeStore'
import type { GroupCallPayload } from './groupCalls'
import { ringGroup } from './groupInvite'

interface Deps {
  listGroupCalls: () => Promise<GroupCallPayload[]>
  meId: () => string | undefined
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '')

/** O push de um grupo ligando: vem como mensagem do grupo, com o id da chamada (backend/internal/push/group_call.go). */
export const isGroupCallNotification = (data: Record<string, unknown> | undefined): boolean => data?.type === 'dm' && text(data.call_id) !== ''

/**
 * Toque no push "está ligando para o grupo": se ainda toca para mim, abre a tela de atender. Se já parou mas a chamada
 * segue, a conversa (que o toque abre) tem o aviso com o Entrar; se acabou, avisa.
 */
export async function handleGroupCallTap(data: Record<string, unknown>, deps: Deps): Promise<void> {
  const callId = text(data.call_id)
  const conversationId = text(data.conversation_id)
  const calls = await deps.listGroupCalls().catch(() => null)
  if (!calls) return
  const call = calls.find((c) => c.call_id === callId)
  const meId = deps.meId()
  if (!call) return useCallNoticeStore.getState().show(`Chamada perdida de ${text(data.name) || 'um grupo'}`)
  if (!meId || !call.ringing.includes(meId)) return
  ringGroup({
    callId,
    conversationId,
    initiator: { id: text(data.caller_id), username: '', display_name: text(data.caller_name) || 'Alguém' },
    name: text(data.name)
  })
}
