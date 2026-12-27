import { request } from '../../../shared/api/client'
import type { User } from '../../auth/store/authStore'

/**
 * Veste no meu perfil a personalização de outra pessoa: faixa, moldura, cor do
 * banner, tema do cartão e estilo do nome. Com serverId, a que ela usa naquele
 * servidor. Devolve a minha conta.
 */
export function copyProfile(userId: string, serverId?: string): Promise<User> {
  return request<User>('/users/me/profile/copy', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId, server_id: serverId })
  })
}
