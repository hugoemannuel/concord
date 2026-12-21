import { request } from '../../../shared/api/client'

// Cópia do desktop (frontend/.../features/personalNotes/api/personalNotes.ts).
// O que anoto sobre outra pessoa só para mim: o apelido de um amigo e uma nota
// sobre qualquer um. O servidor usa a sessão: não há como ler o de outra conta.

export interface FriendNickname {
  user_id: string
  nickname: string
}

const user = (userId: string): string => `/users/${encodeURIComponent(userId)}`

/** Os apelidos que dei a quem é meu amigo agora. */
export function listFriendNicknames(): Promise<FriendNickname[]> {
  return request<FriendNickname[]>('/users/me/friend-nicknames')
}

/** Vazio tira o apelido. Devolve como ficou. */
export function putFriendNickname(userId: string, nickname: string): Promise<{ nickname: string }> {
  return request<{ nickname: string }>(`${user(userId)}/friend-nickname`, {
    method: 'PUT',
    body: JSON.stringify({ nickname })
  })
}

export function getPersonalNote(userId: string): Promise<{ note: string }> {
  return request<{ note: string }>(`${user(userId)}/personal-note`)
}

/** Vazia tira a nota. Devolve como ficou. */
export function putPersonalNote(userId: string, note: string): Promise<{ note: string }> {
  return request<{ note: string }>(`${user(userId)}/personal-note`, {
    method: 'PUT',
    body: JSON.stringify({ note })
  })
}
