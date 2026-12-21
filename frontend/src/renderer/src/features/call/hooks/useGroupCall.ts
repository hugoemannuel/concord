import { useChatStore } from '../../chat/store/chatStore'
import type { ConversationSummary } from '../../chat/api/conversations'
import { shortConversationTitle } from '../../chat/lib/conversations'
import { useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import { useAuthStore } from '../../auth/store/authStore'
import type { GroupCall } from '../lib/groupCalls'
import { useCallStore } from '../store/callStore'
import { useGroupCallStore } from '../store/groupCallStore'

/** A chamada em andamento no grupo, esteja eu nela ou não. */
export function useGroupCall(conversationId: string | null): GroupCall | undefined {
  return useGroupCallStore((s) => (conversationId ? s.calls[conversationId] : undefined))
}

/** Estou na chamada deste grupo? */
export function useInGroupCall(conversationId: string): boolean {
  return useCallStore(
    (s) => s.status !== 'idle' && s.type === 'group' && s.conversationId === conversationId
  )
}

/** O grupo da chamada em que estou e o título dele (null fora de uma chamada em grupo). */
export function useCallGroup(): { conv: ConversationSummary; title: string } | null {
  const conversationId = useCallStore((s) => (s.type === 'group' ? s.conversationId : null))
  const conv = useChatStore((s) =>
    conversationId ? s.conversations.find((c) => c.id === conversationId) : undefined
  )
  const meId = useAuthStore((s) => s.user?.id)
  const nicknames = useFriendNicknames()
  return conv ? { conv, title: shortConversationTitle(conv, meId, nicknames) } : null
}
