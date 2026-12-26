import { create } from 'zustand'
import type { PublicUser } from '../../auth/store/authStore'
import { useAuthStore } from '../../auth/store/authStore'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import type { PendingRequest, RelationshipType, SendRequestResult } from '../api/friends'
import { relationshipOf } from '../../profile/lib/relationship'
import { withPersonLook, type PersonLook } from '../lib/personLook'
import { keepWithId } from '../../../shared/lib/listGuards'
import { createListLoader } from '../../../shared/lib/listLoader'
import { wsOpenSince } from '../../../shared/store/connectionStore'
import {
  listFriends,
  listPending,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  cancelFriendRequest,
  removeFriend,
  listBlocked,
  blockUser,
  unblockUser
} from '../api/friends'

interface FriendState {
  friends: PublicUser[]
  pending: PendingRequest[]
  blocked: PublicUser[]
  /** loadAll já respondeu uma vez: só a primeira carga mostra o skeleton. */
  loaded: boolean
  error: string | null
  fetchFriends: () => Promise<void>
  fetchPending: () => Promise<void>
  /** Algo mudou (ação ou evento): relê as três listas. */
  loadAll: () => Promise<void>
  /** A tela abriu ou a janela voltou: relê só se as listas puderem estar velhas. */
  refresh: () => Promise<void>
  /** Alguém mudou o perfil (user:update): acerta a linha dele nas três listas. */
  updatePerson: (userId: string, look: PersonLook) => void
  sendRequest: (username: string) => Promise<SendRequestResult>
  accept: (username: string) => Promise<void>
  decline: (username: string) => Promise<void>
  cancel: (username: string) => Promise<void>
  remove: (username: string) => Promise<void>
  block: (userId: string) => Promise<void>
  unblock: (userId: string) => Promise<void>
  reset: () => void
}

const refetchOnFocus = (): void => {
  if (!useAuthStore.getState().accessToken) return
  void useFriendStore.getState().refresh()
}

if (typeof window !== 'undefined') {
  window.addEventListener('focus', refetchOnFocus)
}

/** A lista de uma das três leituras; a que falhou fica vazia. */
function settledList<T>(
  result: PromiseSettledResult<T[]>,
  idKey: keyof T & string,
  label: string
): T[] {
  if (result.status === 'fulfilled') return keepWithId<T>(result.value, idKey, label)
  console.error(`[friendStore] ${label} failed:`, result.reason)
  return []
}

/** Lê as três listas; true = as três responderam. */
async function readLists(isCurrent: () => boolean): Promise<boolean> {
  const sameSession = sessionGuard()
  useFriendStore.setState({ error: null })
  const [friends, pending, blocked] = await Promise.allSettled([
    listFriends(),
    listPending(),
    listBlocked()
  ])
  // Largada (prazo) ou de outra conta: quem veio depois cuida do estado.
  if (!sameSession() || !isCurrent()) return false
  useFriendStore.setState({
    friends: settledList<PublicUser>(friends, 'id', 'friends'),
    pending: settledList<PendingRequest>(pending, 'user_id', 'pending'),
    blocked: settledList<PublicUser>(blocked, 'id', 'blocked'),
    loaded: true
  })
  return [friends, pending, blocked].every((r) => r.status === 'fulfilled')
}

const lists = createListLoader({ run: readLists, liveSince: wsOpenSince })

export const useFriendStore = create<FriendState>()((set, get) => ({
  friends: [],
  pending: [],
  blocked: [],
  loaded: false,
  error: null,
  fetchFriends: async () => {
    const sameSession = sessionGuard()
    try {
      const friends = await listFriends()
      if (!sameSession()) return
      set({ friends: keepWithId<PublicUser>(friends, 'id', 'friends') })
    } catch (err) {
      console.error('[friendStore] fetchFriends error:', err)
      if (sameSession()) set({ friends: [] })
    }
  },
  fetchPending: async () => {
    const sameSession = sessionGuard()
    try {
      const pending = await listPending()
      if (!sameSession()) return
      set({ pending: keepWithId<PendingRequest>(pending, 'user_id', 'pending') })
    } catch (err) {
      console.error('[friendStore] fetchPending error:', err)
      if (sameSession()) set({ pending: [] })
    }
  },
  loadAll: lists.load,
  refresh: lists.refresh,
  updatePerson: (userId, look) => {
    const next = withPersonLook(get(), userId, look)
    if (next) set(next)
    // Aceitar e recusar usam o @: sem o novo no evento, só a lista do servidor o traz.
    if (next && !look.username) void lists.load()
    else lists.changed()
  },
  sendRequest: async (username) => {
    const { result } = await sendFriendRequest(username)
    // Pedido cruzado vira amizade na hora: recarrega as duas listas.
    await get().loadAll()
    return result
  },
  accept: async (username) => {
    await acceptFriendRequest(username)
    lists.changed()
    await get().fetchPending()
    await get().fetchFriends()
  },
  decline: async (username) => {
    await declineFriendRequest(username)
    lists.changed()
    await get().fetchPending()
  },
  cancel: async (username) => {
    await cancelFriendRequest(username)
    lists.changed()
    await get().fetchPending()
  },
  remove: async (username) => {
    // A DM continua na lista (como no Discord); só a amizade sai.
    await removeFriend(username)
    set({ friends: get().friends.filter((f) => f.username !== username) })
    lists.changed()
    await get().fetchPending()
  },
  block: async (userId) => {
    await blockUser(userId)
    await get().loadAll()
  },
  unblock: async (userId) => {
    await unblockUser(userId)
    await get().loadAll()
  },
  reset: () => {
    lists.reset()
    set({ friends: [], pending: [], blocked: [], loaded: false, error: null })
  }
}))

/** Relação com alguém (amigo, pedido, bloqueado) pelo que já está carregado. */
export function useRelationship(userId: string | undefined): RelationshipType {
  return useFriendStore((s) => (userId ? relationshipOf(userId, s) : 'none'))
}
