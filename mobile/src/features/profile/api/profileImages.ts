import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import type { User } from '../../auth/store/authStore'
import { MAX_PROFILE_IMAGE_BYTES } from '../lib/profileValidation'

export type ProfileImageKind = 'avatar' | 'banner'
/** O que se envia para o perfil: as fotos e a imagem própria da faixa. */
export type ProfileMediaKind = ProfileImageKind | 'nameplate'

/** O que cada recusa de imagem quer dizer (foto de perfil, de bot e de webhook: a mesma regra). */
export const PROFILE_IMAGE_ERRORS: Record<number, string> = {
  413: fileTooLarge(MAX_PROFILE_IMAGE_BYTES),
  415: 'Use uma imagem PNG, JPG, GIF ou WebP.',
  507: 'O servidor está sem espaço agora. Tente mais tarde.'
}

/** Sobe o avatar ou o banner; devolve a conta atualizada. */
export function uploadProfileImage(kind: ProfileMediaKind, file: UploadFile, onProgress?: (fraction: number) => void): Promise<User> {
  return uploadFile<User>(`/users/me/${kind}`, file, {}, { onProgress }, PROFILE_IMAGE_ERRORS)
}

/** Tira o avatar/banner (volta à inicial do nome / à cor do banner). */
export function deleteProfileImage(kind: ProfileMediaKind): Promise<User> {
  return request<User>(`/users/me/${kind}`, { method: 'DELETE' })
}
