import { useAuthStore } from '../../auth/store/authStore'
import { useFriendStore, useRelationship } from '../../friends/store/friendStore'
import type { PresenceStatus } from '../../friends/lib/presenceStatus'
import { isBotUser } from '../../music/lib/bots'
import { useFriendLook, type FriendLook } from '../../personalNotes/hooks/useFriendNames'
import { dmAccess, type DmAccess } from '../lib/dmAccess'
import { dmPeer, dmSearchUsers, withDmNickname, type DmPeer, type SearchUser } from '../lib/dmPeer'
import { useChatStore, usePresenceStatus } from '../store/chatStore'

export interface DmPeerView {
  peer: DmPeer
  /** Nome (o apelido que dei a ela, se houver) e avatar como a pessoa configurou. */
  look: FriendLook
  status: PresenceStatus
  online: boolean
  blocked: boolean
  /** Os bots nunca atendem chamada: nem os da Salinha, nem os da comunidade. */
  callable: boolean
  access: DmAccess
  searchUsers: SearchUser[]
}

/** Tudo que o cabeçalho e o chat da DM precisam saber da outra pessoa. */
export function useDmPeer(userId: string | undefined): DmPeerView {
  const me = useAuthStore((s) => s.user)
  const friends = useFriendStore((s) => s.friends)
  const conversations = useChatStore((s) => s.conversations)
  const online = useChatStore((s) => Boolean(userId && s.presence[userId]))
  const status = usePresenceStatus(userId)
  const blocked = useRelationship(userId) === 'blocked'
  const withBot = isBotUser(userId)
  const peer = dmPeer(userId, me, friends, conversations)
  const look = useFriendLook(userId, {
    name: peer.name,
    avatarUrl: peer.other?.avatar_url,
    decorationUrl: peer.other?.avatar_decoration_url
  })
  return {
    peer: withDmNickname(peer, look.nicknamed ? look.name : undefined),
    look,
    status,
    online,
    blocked,
    callable: !withBot && !peer.other?.is_bot,
    access: dmAccess(withBot, blocked),
    searchUsers: dmSearchUsers(me, userId, peer).map((u) =>
      look.nicknamed && u.id === userId ? { ...u, nickname: look.name } : u
    )
  }
}
