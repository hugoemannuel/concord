import { request } from '../../../shared/api/client'

// DM em grupo (backend/internal/conversation): criar, renomear, adicionar, remover e sair.

export interface CreatedConversation {
  id: string
  type: 'dm' | 'group'
}

/** Com um amigo só, o servidor devolve a DM 1 a 1. */
export const createGroup = (userIds: string[]): Promise<CreatedConversation> =>
  request<CreatedConversation>('/conversations/group', { method: 'POST', body: JSON.stringify({ user_ids: userIds }) })

export const renameGroup = (id: string, name: string): Promise<unknown> =>
  request(`/conversations/${id}`, { method: 'PUT', body: JSON.stringify({ name }) })

export const addGroupMembers = (id: string, userIds: string[]): Promise<unknown> =>
  request(`/conversations/${id}/members`, { method: 'POST', body: JSON.stringify({ user_ids: userIds }) })

/** Só o dono remove os outros; `me` é sair do grupo. */
export const removeGroupMember = (id: string, userId: string): Promise<unknown> => request(`/conversations/${id}/members/${userId}`, { method: 'DELETE' })

export const leaveGroup = (id: string): Promise<unknown> => removeGroupMember(id, 'me')
