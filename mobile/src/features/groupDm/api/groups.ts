import { request } from '../../../shared/api/client'
import { consumeLeaving, markLeaving } from '../lib/leaving'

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

/** Marca a saída antes: o conversation:remove que volta dela não vira "fui removido". */
export function leaveGroup(id: string): Promise<unknown> {
  markLeaving(id)
  return removeGroupMember(id, 'me').catch((err: unknown) => {
    consumeLeaving(id)
    throw err
  })
}
