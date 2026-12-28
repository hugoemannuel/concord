// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/api/serverProfile.ts): aqui a imagem vem do aparelho.
import { rawRequest, request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import { PROFILE_IMAGE_ERRORS } from '../../profile/api/profileImages'

// Cliente REST da customização do servidor (backend/internal/serverprofile).

/**
 * Um fundo: degradê da paleta (lib/serverArt), cor livre ou degradê próprio (só no
 * banner, lib/bannerFill) ou imagem enviada. Ordem: imagem > cores > paleta. Com
 * cores, `preset` é a reserva que as versões antigas mostram (ADR 0099).
 */
export interface ServerArt {
  preset: string
  image: string
  /** 1 cor = sólida; 2 a 4 = degradê. Ausente = sem cor livre. */
  colors?: string[]
  /** Direção do degradê em graus (0 = para cima, 180 = para baixo). */
  angle?: number
  /** A imagem se mexe e tem quadro parado em `<image>/static` (só no banner; quem diz é o servidor). */
  animated?: boolean
}

export interface ServerTrait {
  emoji: string
  text: string
}

/** Jogo em destaque; app_id e icon_hash só nos da Steam. */
export interface ServerGame {
  name: string
  app_id?: number
  icon_hash?: string
}

/** A parte do fundo feita à mão (ADR 0148); campo ausente = automático. */
export interface ServerThemeCustom {
  /** 1 cor = fundo liso; 2 a 4 = degradê na direção de `angle`. */
  colors?: string[]
  angle?: number
  border?: string
  text?: string
  /** Desfoque da imagem em px, 0–20. */
  blur?: number
  /** Parte da imagem que fica à vista (appearance/lib/imagePosition). */
  position?: string
}

export interface ServerTheme {
  starter: string
  image: string
  dim: number
  /** Ao salvar: ausente mantém o que havia, `{}` volta ao padrão. */
  custom?: ServerThemeCustom
}

export interface ServerTag {
  server_id: string
  name: string
  badge: string
  color: string
}

export interface ServerProfile {
  banner: ServerArt
  traits: ServerTrait[]
  description: string
  games: ServerGame[]
  private: boolean
  strip: ServerArt
  theme: ServerTheme
  tag: ServerTag | null
}

/** O cartão do servidor. locked: perfil privado para quem está fora (só isso volta). */
export interface ServerCard {
  server_id?: string
  locked: boolean
  name?: string
  icon_url?: string | null
  created_at?: string
  member_count: number
  online_count: number
  is_member: boolean
  profile?: ServerProfile
}

/** Edição da tag; name vazio tira a tag do servidor. */
export interface TagEdit {
  name: string
  badge: string
  color: string
}

/** Só o que veio muda. */
export interface ProfilePatch {
  banner?: ServerArt
  traits?: ServerTrait[]
  description?: string
  games?: ServerGame[]
  private?: boolean
  strip?: ServerArt
  theme?: ServerTheme
  tag?: TagEdit
}

export interface TagOption extends ServerTag {
  server_name: string
  server_icon_url?: string | null
}

export interface MyServerTags {
  current: ServerTag | null
  options: TagOption[]
}

export function getServerCard(serverId: string, invite?: string): Promise<ServerCard> {
  const query = invite ? `?invite=${encodeURIComponent(invite)}` : ''
  return request<ServerCard>(`/servers/${serverId}/card${query}`)
}

/** Cartão da prévia do link: público (abre antes do login). */
export function getInviteCard(code: string, signedIn = false): Promise<ServerCard> {
  const path = `/invites/${encodeURIComponent(code)}/card`
  return signedIn ? request<ServerCard>(path) : rawRequest<ServerCard>(path)
}

export function updateServerProfile(serverId: string, patch: ProfilePatch): Promise<ServerCard> {
  return request<ServerCard>(`/servers/${serverId}/profile`, {
    method: 'PUT',
    body: JSON.stringify(patch)
  })
}

export interface UploadedImage {
  url: string
  /** Ausente em servidor antigo, que só aceita imagem parada. */
  animated?: boolean
}

/** Com o quadro parado junto, a imagem pode animar (só o banner anima). */
export function uploadServerProfileImage(serverId: string, file: UploadFile, still?: UploadFile): Promise<UploadedImage> {
  const path = `/servers/${serverId}/profile/image`
  return uploadFile<UploadedImage>(still ? `${path}?use=banner` : path, file, {}, still ? { extra: { static: still } } : {}, PROFILE_IMAGE_ERRORS)
}

export async function getMemberGames(serverId: string): Promise<ServerGame[]> {
  const { games } = await request<{ games: ServerGame[] }>(`/servers/${serverId}/profile/member-games`)
  return games
}

export async function lookupServerTags(userIds: string[]): Promise<Record<string, ServerTag>> {
  const { tags } = await request<{ tags: Record<string, ServerTag> }>('/server-tags/lookup', {
    method: 'POST',
    body: JSON.stringify({ user_ids: userIds })
  })
  return tags
}

export function getMyServerTags(): Promise<MyServerTags> {
  return request<MyServerTags>('/users/me/server-tag')
}

export function applyServerTag(serverId: string): Promise<{ tag: ServerTag }> {
  return request<{ tag: ServerTag }>('/users/me/server-tag', {
    method: 'PUT',
    body: JSON.stringify({ server_id: serverId })
  })
}

export function clearServerTag(): Promise<void> {
  return request<void>('/users/me/server-tag', { method: 'DELETE' })
}
