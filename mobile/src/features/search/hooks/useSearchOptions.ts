import { useEffect, useMemo } from 'react'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { SearchScope } from '../api/search'
import { textChannels, usersFromMembers, usersFromPeople } from '../lib/searchPeople'

const NONE: never[] = []

/** Pessoas (from:/mentions:) e canais (in:) que a busca sugere no servidor ou na conversa. */
export function useSearchOptions(scope: SearchScope) {
  const serverId = scope.kind === 'server' ? scope.id : undefined
  const conversationId = scope.kind === 'conversation' ? scope.id : undefined
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const channels = useServersStore((s) => (serverId ? s.channelsByServer[serverId] : undefined) ?? NONE)
  const people = useConversationsStore((s) => (conversationId ? s.conversations.find((c) => c.id === conversationId)?.members : undefined) ?? NONE)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  useEffect(() => {
    if (serverId) void useServerMembersStore.getState().load(serverId)
  }, [serverId])
  return useMemo(
    () => ({ users: serverId ? usersFromMembers(members) : usersFromPeople(people, nicknames), channels: textChannels(channels) }),
    [serverId, members, people, channels, nicknames]
  )
}
