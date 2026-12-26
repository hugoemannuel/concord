import { request } from '../../../shared/api/client'
import type { CosmeticLook } from '../../../shared/lib/cosmetics'

/** Outra pessoa: o backend nunca manda o e-mail de ninguém além do da própria conta. */
export interface Friend extends CosmeticLook {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

export interface PendingRequest extends CosmeticLook {
  user_id: string
  username: string
  display_name: string
  avatar_url?: string | null
  direction: 'incoming' | 'outgoing'
  created_at: string
}

/** 'accepted' = a outra pessoa já tinha pedido: viraram amigos na hora. */
export type SendRequestResult = 'sent' | 'accepted'

const enc = encodeURIComponent
const message = (path: string, method: string): Promise<{ message: string }> => request(path, { method })

export const listFriends = (): Promise<Friend[]> => request<Friend[]>('/friends')
export const listPending = (): Promise<PendingRequest[]> => request<PendingRequest[]>('/friends/pending')
export const listBlocked = (): Promise<Friend[]> => request<Friend[]>('/friends/blocked')

export function sendFriendRequest(username: string): Promise<{ message: string; result: SendRequestResult }> {
  return request('/friends/request', { method: 'POST', body: JSON.stringify({ username }) })
}

export const acceptFriendRequest = (username: string) => message(`/friends/${enc(username)}/accept`, 'PUT')
export const declineFriendRequest = (username: string) => message(`/friends/${enc(username)}/decline`, 'PUT')
export const cancelFriendRequest = (username: string) => message(`/friends/request/${enc(username)}`, 'DELETE')
export const removeFriend = (username: string) => message(`/friends/${enc(username)}`, 'DELETE')
export const blockUser = (userId: string) => message(`/users/${userId}/block`, 'PUT')
export const unblockUser = (userId: string) => message(`/users/${userId}/block`, 'DELETE')

export type RelationshipType = 'none' | 'friend' | 'incoming' | 'outgoing' | 'blocked'

export interface MutualServer {
  id: string
  name: string
  icon_url?: string | null
}

export interface Relationship {
  type: RelationshipType
  mutual_friends: Friend[]
  mutual_servers: MutualServer[]
}

export const getRelationship = (userId: string): Promise<Relationship> =>
  request<Relationship>(`/users/${enc(userId)}/relationship`)
