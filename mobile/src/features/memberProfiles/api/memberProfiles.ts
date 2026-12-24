// Cópia do desktop (frontend/src/renderer/src/features/memberProfiles/api/memberProfiles.ts): aqui a imagem vem do aparelho.
import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import { PROFILE_IMAGE_ERRORS, type ProfileMediaKind } from '../../profile/api/profileImages'
import type { MemberProfileView } from '../lib/memberProfile'

const base = (serverId: string): string => `/servers/${encodeURIComponent(serverId)}/my-profile`

/** O meu perfil neste servidor, o apelido e se posso mudar o apelido. */
export function getMemberProfile(serverId: string): Promise<MemberProfileView> {
  return request<MemberProfileView>(base(serverId))
}

/** Campo ausente não muda; null volta ao padrão; valor sobrescreve. */
export function patchMemberProfile(
  serverId: string,
  patch: Record<string, unknown>
): Promise<MemberProfileView> {
  return request<MemberProfileView>(base(serverId), { method: 'PATCH', body: JSON.stringify(patch) })
}

/** Apaga o perfil deste servidor: volto a ser só o perfil global. */
export function deleteMemberProfile(serverId: string): Promise<MemberProfileView> {
  return request<MemberProfileView>(base(serverId), { method: 'DELETE' })
}

export function uploadMemberProfileImage(serverId: string, kind: ProfileMediaKind, file: UploadFile, onProgress?: (fraction: number) => void): Promise<MemberProfileView> {
  return uploadFile<MemberProfileView>(`${base(serverId)}/${kind}`, file, {}, { onProgress }, PROFILE_IMAGE_ERRORS)
}

/** A imagem volta a herdar do perfil global. */
export function resetMemberProfileImage(
  serverId: string,
  kind: ProfileMediaKind
): Promise<MemberProfileView> {
  return request<MemberProfileView>(`${base(serverId)}/${kind}`, { method: 'DELETE' })
}
