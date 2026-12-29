import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useActivities } from '../../activity/hooks/useActivities'
import { withFriendNicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { Friend } from '../api/friends'
import { friendSections, type FriendListTab, type FriendSection } from '../lib/friendSections'
import { useFriendsStore } from '../store/friendsStore'
import { usePresenceStore } from '../store/presenceStore'

export interface FriendSectionsState {
  sections: FriendSection[]
  /** Os amigos com o apelido que dei no lugar do nome. */
  friends: Friend[]
  /** A aba não tem ninguém, mesmo sem a busca. */
  empty: boolean
  /** Ainda não dá para dizer que está vazia: as listas (ou o status dos amigos) não chegaram. */
  loading: boolean
  failed: boolean
  reload: () => Promise<unknown>
}

const readPresence = (ids: string): Promise<void> => usePresenceStore.getState().load(ids.split(',').filter(Boolean))

/** As listas da tela de Amigos, com o status e a atividade de cada um em dia. */
export function useFriendSections(tab: FriendListTab, query: string): FriendSectionsState {
  const { friends, pending, blocked, status } = useFriendsStore(useShallow((s) => ({ friends: s.friends, pending: s.pending, blocked: s.blocked, status: s.status })))
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const onlineIds = usePresenceStore(useShallow((s) => friends.filter((f) => (s.statuses[f.id] ?? 'offline') !== 'offline').map((f) => f.id)))
  const [presenceRead, setPresenceRead] = useState(false)

  // Ao vivo quem cuida é o useFriendsLive (sempre ligado); abrir a tela relê, para garantir.
  useEffect(() => void useFriendsStore.getState().load(), [])
  const ids = friends.map((f) => f.id).join(',')
  useActivities(ids.split(','))
  useEffect(() => {
    if (ids) void readPresence(ids).then(() => setPresenceRead(true))
  }, [ids])

  const lists = useMemo(() => ({ friends, pending, blocked, onlineIds, nicknames }), [friends, pending, blocked, onlineIds, nicknames])
  const sections = useMemo(() => friendSections(tab, lists, query), [tab, lists, query])
  const empty = useMemo(() => friendSections(tab, lists).length === 0, [tab, lists])
  const named = useMemo(() => withFriendNicknames(friends, nicknames), [friends, nicknames])
  const listsPending = status === 'idle' || status === 'loading'
  const statusPending = tab === 'online' && friends.length > 0 && !presenceRead
  return {
    sections,
    friends: named,
    empty,
    loading: empty && (listsPending || statusPending),
    failed: status === 'error',
    reload: () => Promise.all([useFriendsStore.getState().load(), readPresence(ids)])
  }
}
