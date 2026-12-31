import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { request } from '../../../shared/api/client'
import { uploadTo, type UploadFile, type UploadMessages } from '../../../shared/api/upload'
import type { ProfileLink, PublicUser, User } from '../../auth/store/authStore'
import type { ChosenStatus, PresenceStatus } from '../../friends/lib/presenceStatus'
import { MAX_PROFILE_IMAGE_BYTES, type ProfileFields } from '../lib/profileValidation'
import type { NoteMusic } from '../../noteMusic/lib/noteMusic'
import type { NameStyle } from '../lib/nameStyle'
import type { ProfileTheme } from '../lib/profileTheme'
import type { ProfileRelationship } from '../lib/profileRelationship'
import type { NameplateMode } from '../lib/cosmetics'

export function getMe(): Promise<User> {
  return request<User>('/users/me')
}

export function searchUsers(username: string): Promise<PublicUser[]> {
  return request<PublicUser[]>(`/users/search?username=${encodeURIComponent(username)}`)
}

/** O que os outros veem no cartão de perfil (sem e-mail; status efetivo). */
export interface PublicProfile {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  pronouns: string
  bio: string
  status_text: string
  /** A música da nota; ausente = sem música. */
  note_music?: NoteMusic | null
  links: ProfileLink[]
  status: PresenceStatus
  is_bot?: boolean
  name_style?: NameStyle
  /** Borda, fundo e efeito do cartão (ausente = padrão). */
  profile_theme?: ProfileTheme
  /** Faixa efetiva (o banner ou a imagem própria); ausente = sem faixa. */
  nameplate_url?: string | null
  /** Moldura do avatar; ausente = sem moldura. */
  avatar_decoration_id?: string | null
  avatar_decoration_url?: string | null
  /** Vínculo comigo; sem vínculo (none), username vem vazio. Não vem no user:update. */
  relationship?: ProfileRelationship
  created_at: string
}

export function getProfile(userId: string): Promise<PublicProfile> {
  return request<PublicProfile>(`/users/${encodeURIComponent(userId)}/profile`)
}

export function updateProfile(fields: ProfileFields): Promise<User> {
  return request<User>('/users/me/profile', {
    method: 'PUT',
    body: JSON.stringify({ ...fields, links: fields.links.map((url) => ({ url })) })
  })
}

export function setStatus(status: ChosenStatus): Promise<User> {
  return request<User>('/users/me/status', { method: 'PUT', body: JSON.stringify({ status }) })
}

export function setStatusText(statusText: string): Promise<User> {
  return request<User>('/users/me/status-text', {
    method: 'PUT',
    body: JSON.stringify({ status_text: statusText })
  })
}

export type ProfileImageKind = 'avatar' | 'banner'

export function deleteProfileImage(kind: ProfileImageKind): Promise<User> {
  return request<User>(`/users/me/${kind}`, { method: 'DELETE' })
}

/**
 * Sobe o avatar/banner. GIF vai com o primeiro quadro em "static" (o app
 * mostra parado nas listas). XMLHttpRequest pelo progresso e sem o limite de
 * 15 s do request (10 MB numa conexão lenta demora).
 */
export function uploadProfileImage(
  kind: ProfileImageKind,
  file: Blob,
  staticFrame?: Blob,
  onProgress?: (fraction: number) => void
): Promise<User> {
  return uploadImage<User>(`/users/me/${kind}`, kind, file, staticFrame, onProgress)
}

/** Faixa (imagem própria) (#482). */
export type CosmeticImageKind = 'nameplate'

/** Sobe a imagem da faixa (GIF com o quadro parado em "static"). */
export function uploadCosmetic(
  kind: CosmeticImageKind,
  file: Blob,
  staticFrame?: Blob,
  onProgress?: (fraction: number) => void
): Promise<User> {
  return uploadImage<User>(`/users/me/${kind}`, kind, file, staticFrame, onProgress)
}

export function deleteCosmetic(kind: CosmeticImageKind): Promise<User> {
  return request<User>(`/users/me/${kind}`, { method: 'DELETE' })
}

/** Grava o preset da moldura do avatar (null remove). */
export function setDecoration(presetId: string | null): Promise<User> {
  if (!presetId) {
    return request<User>('/users/me/decoration', { method: 'DELETE' })
  }
  return request<User>('/users/me/decoration', {
    method: 'PUT',
    body: JSON.stringify({ preset_id: presetId })
  })
}

/** Liga ou desliga a faixa, ou troca entre o banner e a imagem própria. */
export function setNameplateMode(mode: NameplateMode): Promise<User> {
  return request<User>('/users/me/nameplate-mode', {
    method: 'PUT',
    body: JSON.stringify({ mode })
  })
}

const UPLOAD_ERRORS: Record<number, string> = {
  413: fileTooLarge(MAX_PROFILE_IMAGE_BYTES),
  415: 'Use uma imagem PNG, JPG, GIF ou WebP.',
  507: 'O servidor está sem espaço agora. Tente mais tarde.'
}

const IMAGE_UPLOAD_MESSAGES: UploadMessages = {
  http: (status, serverError) => UPLOAD_ERRORS[status] ?? serverError ?? 'Falha no envio',
  network: 'Sem conexão com o servidor.'
}

/** Mesmo upload do avatar, para o caminho dado (ícone do grupo também usa). */
export function uploadImage<T>(
  path: string,
  name: string,
  file: Blob,
  staticFrame?: Blob,
  onProgress?: (fraction: number) => void
): Promise<T> {
  const files: UploadFile[] = [{ field: 'file', blob: file, filename: name }]
  if (staticFrame) files.push({ field: 'static', blob: staticFrame, filename: `${name}-static` })
  return uploadTo<T>(path, { files }, { onProgress, messages: IMAGE_UPLOAD_MESSAGES })
}

/** Quem pode mandar pedido de amizade (Privacidade e segurança). */
export type FriendRequestPolicy = 'everyone' | 'mutual_friends' | 'mutual_servers' | 'nobody'

export interface Privacy {
  friend_request_policy: FriendRequestPolicy
  /** Membros de servidores em comum (sem amizade) podem mandar DM. */
  allow_server_dms: boolean
}

export function getPrivacy(): Promise<Privacy> {
  return request<Privacy>('/users/me/privacy')
}

export function updatePrivacy(privacy: Privacy): Promise<Privacy> {
  return request<Privacy>('/users/me/privacy', { method: 'PUT', body: JSON.stringify(privacy) })
}
