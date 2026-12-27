import { request } from '../../../shared/api/client'
import type { User } from '../../auth/store/authStore'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import type { ProfileFields } from '../lib/profileValidation'
import type { ProfileData } from '../lib/profileTypes'

/** O cartão de qualquer usuário (o do próprio vem da sessão, em /users/me). */
export const getProfile = (userId: string): Promise<ProfileData> =>
  request<ProfileData>(`/users/${encodeURIComponent(userId)}/profile`)

/** Salva o perfil (o backend recebe cada link como { url }). Devolve a conta atualizada. */
export function updateProfile(fields: ProfileFields): Promise<User> {
  return request<User>('/users/me/profile', {
    method: 'PUT',
    body: JSON.stringify({ ...fields, links: fields.links.map((url) => ({ url })) })
  })
}

/** Troca o meu status (online, ausente, não perturbe, invisível). Devolve a conta atualizada. */
export function setMyStatus(status: ChosenStatus): Promise<User> {
  return request<User>('/users/me/status', { method: 'PUT', body: JSON.stringify({ status }) })
}

/** Troca apenas a nota do meu perfil (vazio limpa a nota). Devolve a conta atualizada. */
export function setMyStatusText(statusText: string): Promise<User> {
  return request<User>('/users/me/status-text', { method: 'PUT', body: JSON.stringify({ status_text: statusText }) })
}

/** Quem pode mandar pedido de amizade (Privacidade e segurança). */
export type FriendRequestPolicy = 'everyone' | 'mutual_friends' | 'mutual_servers' | 'nobody'

export interface Privacy {
  friend_request_policy: FriendRequestPolicy
  /** Membros de servidores em comum (sem amizade) podem mandar DM. */
  allow_server_dms: boolean
}

export const getPrivacy = (): Promise<Privacy> => request<Privacy>('/users/me/privacy')

export const updatePrivacy = (privacy: Privacy): Promise<Privacy> => request<Privacy>('/users/me/privacy', { method: 'PUT', body: JSON.stringify(privacy) })
