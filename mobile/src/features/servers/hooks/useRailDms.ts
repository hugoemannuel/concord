import { useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { railDmsOf } from '../../chat/lib/unreadCounts'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { callRailItem, railItems, type PrivateCall, type RailItem } from '../lib/railDms'

/** A chamada privada em que estou (ligando também conta); canal de voz e chamada tocando para mim: null. */
function usePrivateCall(): PrivateCall | null {
  const type = useCallSessionStore((s) => (isInCall(s) && s.kind !== 'channel' ? s.kind : null))
  const conversationId = useCallSessionStore((s) => s.conversationId)
  const name = useCallSessionStore((s) => s.name)
  const firstAvatar = useParticipantsStore((s) => s.people[0]?.avatar_url ?? null)
  return useMemo(
    () => (type ? { conversationId, type, name, personAvatar: type === 'dm' ? firstAvatar : null } : null),
    [type, conversationId, name, firstAvatar]
  )
}

/** O que vai logo abaixo do ícone de DMs: a conversa da minha chamada e as não lidas. */
export function useRailDms(): RailItem[] {
  const conversations = useConversationsStore((s) => s.conversations)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const myId = useAuthStore((s) => s.user?.id)
  const call = usePrivateCall()
  return useMemo(
    () => railItems(railDmsOf(conversations, myId, nicknames), callRailItem(call, conversations, myId, nicknames)),
    [conversations, myId, nicknames, call]
  )
}
