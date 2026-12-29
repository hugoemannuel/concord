import type { User } from '../../auth/store/authStore'
import type { GuestSession } from '../api/guestInvites'

/**
 * O visitante sem conta no formato de usuário do app (authStore): só id, @ e
 * nome; o resto fica vazio (ele não tem perfil nem e-mail). Puro.
 */
export function guestAsUser(session: Pick<GuestSession, 'user'>): User {
  const { id, username, display_name } = session.user
  return { id, username, display_name, email: '' }
}
