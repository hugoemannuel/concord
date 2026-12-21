import { useEffect, useMemo } from 'react'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useConversationsStore } from '../store/conversationsStore'
import { mentionDirectory, type MentionDirectory } from '../lib/mentionDirectory'

const NONE: never[] = []

/** Quem dá para mencionar na sala aberta: canal (serverId) pelos membros e cargos; DM e grupo pelos participantes. */
export function useMentionDirectory(serverId: string | undefined, conversationId: string | undefined): MentionDirectory {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const people = useConversationsStore((s) => (conversationId ? s.conversations.find((c) => c.id === conversationId)?.members : undefined) ?? NONE)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  useEffect(() => {
    if (serverId) void useServerMembersStore.getState().load(serverId)
  }, [serverId])
  return useMemo(() => (serverId ? mentionDirectory({ members, roles }) : mentionDirectory({ people, nicknames })), [serverId, members, roles, people, nicknames])
}
