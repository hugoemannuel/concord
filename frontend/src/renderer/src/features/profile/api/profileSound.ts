import { request } from '../../../shared/api/client'
import type { User } from '../../auth/store/authStore'
import type { ProfileSoundKind } from '../../call/lib/profileSound'

/** A rota de cada som do perfil (POST/DELETE /users/me/<rota>). */
const ROUTE: Record<ProfileSoundKind, string> = {
  entrance: 'entrance-sound',
  exit: 'exit-sound',
  live: 'live-sound'
}

/**
 * Sobe o som: o corpo é o próprio arquivo (até 2 MB) e a duração medida pelo
 * app vai na URL. Devolve a conta com a URL nova.
 */
export function uploadProfileSound(
  kind: ProfileSoundKind,
  file: File,
  durationMs: number
): Promise<User> {
  return request<User>(`/users/me/${ROUTE[kind]}?duration_ms=${Math.round(durationMs)}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file
  })
}

/** Volta ao som padrão. */
export function deleteProfileSound(kind: ProfileSoundKind): Promise<User> {
  return request<User>(`/users/me/${ROUTE[kind]}`, { method: 'DELETE' })
}
