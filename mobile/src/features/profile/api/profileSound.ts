import { request } from '../../../shared/api/client'
import type { UploadFile } from '../../../shared/api/upload'
import type { User } from '../../auth/store/authStore'
import type { ProfileSoundKind } from '../lib/profileSound'

/** Sobe o som: o corpo é o próprio arquivo e a duração medida vai na URL. Devolve a conta com o som novo. */
export async function uploadProfileSound(kind: ProfileSoundKind, file: UploadFile, durationMs: number): Promise<User> {
  const body = await (await fetch(file.uri)).blob()
  return request<User>(`/users/me/${kind}-sound?duration_ms=${Math.round(durationMs)}`, {
    method: 'POST',
    headers: { 'Content-Type': file.mimeType || 'application/octet-stream' },
    body
  })
}

/** Volta ao som padrão. */
export const deleteProfileSound = (kind: ProfileSoundKind): Promise<User> => request<User>(`/users/me/${kind}-sound`, { method: 'DELETE' })
