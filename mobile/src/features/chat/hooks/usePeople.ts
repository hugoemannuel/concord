import { useEffect, useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import { getProfile } from '../../profile/api/users'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { resolveReactionPeople, type PersonFields, type ReactionPerson } from '../lib/reactionPeople'
import { useConversationsStore } from '../store/conversationsStore'

const byId = (people: ({ id: string } & PersonFields)[]): Record<string, PersonFields> => Object.fromEntries(people.map((p) => [p.id, p]))

/** Nome e foto de cada pessoa da lista. Quem o app ainda não conhece é buscado com ela aberta. */
export function usePeople(userIds: string[], serverId: string | null | undefined, nicknames: Nicknames | undefined): ReactionPerson[] {
  const profiles = useProfileCardStore((s) => s.cards)
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const me = useAuthStore((s) => s.user)
  const friends = useFriendsStore((s) => s.friends)
  const conversations = useConversationsStore((s) => s.conversations)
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
