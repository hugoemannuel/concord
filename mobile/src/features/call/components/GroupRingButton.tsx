import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { IconButton } from '../../../shared/ui/IconButton'
import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { ringGroupCall } from '../api/calls'
import { useGroupCall } from '../hooks/useGroupCalls'
import { missingFromCall } from '../lib/groupCalls'
import { useCallSessionStore } from '../store/callSessionStore'

async function callAgain(callId: string): Promise<void> {
  try {
    const { ringing } = await ringGroupCall(callId)
    showToast(ringing.length > 0 ? 'Chamando quem não entrou…' : 'Não dá para chamar agora.')
  } catch (err) {
    showToast(err instanceof ApiError && err.status === 429 ? err.message : 'Não foi possível chamar.', 'error')
  }
}

/** Na chamada de grupo: toca de novo para quem ainda não entrou. Com todos dentro (ou já tocando), some. */
export function GroupRingButton() {
  const conversationId = useCallSessionStore((s) => (s.kind === 'group' ? s.conversationId : null))
  const call = useGroupCall(conversationId)
  const members = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId)?.members)
  const meId = useAuthStore((s) => s.user?.id)
  const idle = missingFromCall(members ?? [], call, meId).filter((m) => !call?.ringing.includes(m.id))
  if (!call || idle.length === 0) return null
  return <IconButton icon="person-add" label="Chamar quem não entrou" onPress={() => void callAgain(call.callId)} />
}
