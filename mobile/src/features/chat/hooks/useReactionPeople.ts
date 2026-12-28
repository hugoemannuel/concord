import { useEffect, useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { getProfile } from '../../profile/api/users'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useMessageTextInfo } from '../components/markdown/messageTextContext'
import { resolveReactionPeople, type PersonFields, type ReactionPerson } from '../lib/reactionPeople'
import { useConversationsStore } from '../store/conversationsStore'

const byId = (people: ({ id: string } & PersonFields)[]): Record<string, PersonFields> => Object.fromEntries(people.map((p) => [p.id, p]))

/** Quem reagiu, com nome e foto. Quem o app ainda não conhece é buscado com a lista aberta. */
export function useReactionPeople(userIds: string[]): ReactionPerson[] {
  const info = useMessageTextInfo()
  const serverId = info?.serverId
  const profiles = useProfileCardStore((s) => s.cards)
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const me = useAuthStore((s) => s.user)
  const friends = useFriendsStore((s) => s.friends)
  const conversations = useConversationsStore((s) => s.conversations)
  const friendNicknames = useFriendNicknameStore((s) => s.nicknames)
  const nicknames = serverId ? info?.nicknames : friendNicknames
  const { people, missing } = useMemo(() => {
    const lists = [
      profiles,
      Object.fromEntries((members ?? []).map((m) => [m.user_id, m])),
      me ? { [me.id]: me } : {},
      byId(friends),
      byId(conversations.flatMap((c) => c.members ?? []))
    ]
    return resolveReactionPeople(userIds, { lists, nicknames })
  }, [userIds, profiles, members, me, friends, conversations, nicknames])

  const missingKey = missing.join(',')
  useEffect(() => {
    if (!missingKey) return
    // Falhou: a pessoa continua como "Usuário".
    for (const id of missingKey.split(',')) getProfile(id).then(useProfileCardStore.getState().put, () => {})
  }, [missingKey])
  return people
}
