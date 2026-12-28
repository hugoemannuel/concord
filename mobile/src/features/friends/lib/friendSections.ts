import type { CosmeticLook } from '../../../shared/lib/cosmetics'
import { withFriendNicknames, type Nicknames } from '../../personalNotes/lib/friendNames'
import type { Friend, PendingRequest } from '../api/friends'
import { sortByName, splitPending } from './friendLists'
import { filterPeople } from './personFilter'

export type FriendListTab = 'online' | 'all' | 'pending' | 'blocked'
export type FriendItemKind = 'friend' | 'incoming' | 'outgoing' | 'blocked'

export interface ListedPerson extends CosmeticLook {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

/** Uma linha da tela de Amigos: a pessoa e o que ela é ali (define o texto e os botões). */
export interface FriendItem {
  kind: FriendItemKind
  person: ListedPerson
}

export interface FriendSection {
  title: string
  data: FriendItem[]
}

export interface FriendLists {
  friends: Friend[]
  pending: PendingRequest[]
  blocked: Friend[]
  onlineIds: string[]
  nicknames: Nicknames
}

function section(title: string, kind: FriendItemKind, people: ListedPerson[]): FriendSection[] {
  return people.length > 0 ? [{ title, data: people.map((person) => ({ kind, person })) }] : []
}

const requester = ({ user_id, ...rest }: PendingRequest): ListedPerson & Pick<PendingRequest, 'direction' | 'created_at'> => ({ ...rest, id: user_id })

/** As pessoas de cada aba já filtradas pela busca, com os títulos do desktop. Nos amigos, o nome é o apelido que dei. */
export function friendSections(tab: FriendListTab, lists: FriendLists, query = ''): FriendSection[] {
  const named = (list: Friend[]): Friend[] => sortByName(withFriendNicknames(filterPeople(list, query, lists.nicknames), lists.nicknames))
  if (tab === 'all') return section('Todos os amigos', 'friend', named(lists.friends))
  if (tab === 'blocked') return section('Bloqueados', 'blocked', sortByName(filterPeople(lists.blocked, query)))
  if (tab === 'online') {
    const online = new Set(lists.onlineIds)
    return section('Online', 'friend', named(lists.friends.filter((f) => online.has(f.id))))
  }
  const { incoming, outgoing } = splitPending(lists.pending)
  return [...section('Recebidos', 'incoming', filterPeople(incoming.map(requester), query)), ...section('Enviados', 'outgoing', filterPeople(outgoing.map(requester), query))]
}
