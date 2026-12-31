import type { NameStyleSource } from '../../memberProfiles/lib/serverNameStyle'
import { peerNameStyle } from '../../personalNotes/lib/friendNameStyle'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useConversationsStore } from '../store/conversationsStore'

/** O estilo do nome da pessoa de uma DM 1 a 1 (com o apelido que dei, sem estilo). Grupo e canal não têm. */
export function usePeerNameStyle(conversationId: string | null): NameStyleSource {
  const peer = useConversationsStore((s) => (conversationId ? s.conversations.find((c) => c.id === conversationId && c.type === 'dm')?.other_user : undefined))
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  return peerNameStyle(peer, nicknames)
}
