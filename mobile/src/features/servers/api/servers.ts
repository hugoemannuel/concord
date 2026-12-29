import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import { MAX_PROFILE_IMAGE_BYTES } from '../../profile/lib/profileValidation'

export interface Server {
  id: string
  name: string
  icon_url?: string
  owner_id: string
  primary_channel_id?: string | null
  /** O servidor oficial da Salinha, em que toda conta nasce (ADR 0144). */
  official?: boolean
  /** Quando a equipe da Salinha suspendeu (null ou ausente = ativo, ADR 0154). */
  suspended_at?: string | null
  /** O motivo, que os membros veem. */
  suspended_reason?: string
}

export function listServers(): Promise<Server[]> {
  return request<Server[]>('/servers')
}

export function createServer(input: { name: string }): Promise<Server> {
  return request<Server>('/servers', { method: 'POST', body: JSON.stringify(input) })
}

/** Só o dono: apaga o servidor com canais e mensagens. */
export function deleteServer(serverId: string): Promise<void> {
  return request<void>(`/servers/${serverId}`, { method: 'DELETE' })
}

/** Código de convite do servidor (qualquer membro pode ver e compartilhar). */
export function getInviteCode(serverId: string): Promise<{ code: string }> {
  return request<{ code: string }>(`/servers/${serverId}/invite-code`)
}

/** "Gerar novo link": troca o código (o link antigo para de funcionar). */
export function rotateInviteCode(serverId: string): Promise<{ code: string }> {
  return request<{ code: string }>(`/servers/${serverId}/invite-code/reset`, { method: 'POST' })
}

/** Entra no servidor do código. Já sendo membro, só devolve o servidor. */
export function joinServerByCode(code: string): Promise<Server> {
  return request<Server>('/invites/join', { method: 'POST', body: JSON.stringify({ code }) })
}

/** Sai do servidor (o dono não sai: apaga o servidor). */
export function leaveServer(serverId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/leave`, { method: 'POST' })
}

/** Só o nome: sem icon_url o backend mantém o ícone atual. */
export function updateServer(serverId: string, input: { name: string }): Promise<Server> {
  return request<Server>(`/servers/${serverId}`, { method: 'PUT', body: JSON.stringify(input) })
}

/** Dono ou quem gerencia o servidor: o canal que recebe os avisos. */
export function setPrimaryChannel(serverId: string, channelId: string): Promise<Server> {
  return request<Server>(`/servers/${serverId}/primary-channel`, { method: 'PUT', body: JSON.stringify({ channel_id: channelId }) })
}

const ICON_ERRORS: Record<number, string> = {
  413: fileTooLarge(MAX_PROFILE_IMAGE_BYTES),
  415: 'Use uma imagem PNG, JPG, GIF ou WebP.',
  507: 'O servidor está sem espaço agora. Tente mais tarde.'
}

/** Ícone por upload (PNG, JPG, WebP ou GIF): o mesmo pipeline do avatar. */
export function uploadServerIcon(serverId: string, file: UploadFile, onProgress?: (fraction: number) => void): Promise<Server> {
  return uploadFile<Server>(`/servers/${serverId}/icon`, file, {}, { onProgress }, ICON_ERRORS)
}

export function removeServerIcon(serverId: string): Promise<Server> {
  return request<Server>(`/servers/${serverId}/icon`, { method: 'DELETE' })
}

/** Quem tem KICK_MEMBERS expulsa o membro (ele pode voltar por convite). */
export function kickMember(serverId: string, userId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/members/${userId}`, { method: 'DELETE' })
}

export interface NicknameResult {
  server_id: string
  user_id: string
  nickname: string | null
}

/** Muda o apelido de alguém no servidor ("" tira). */
export function setMemberNickname(serverId: string, userId: string, nickname: string): Promise<NicknameResult> {
  return request<NicknameResult>(`/servers/${serverId}/members/${userId}/nickname`, { method: 'PUT', body: JSON.stringify({ nickname }) })
}

export interface ServerBan {
  server_id: string
  user_id: string
  username: string
  display_name: string
  avatar_url?: string | null
  banned_by?: string | null
  reason?: string | null
  created_at?: string
}

export function listBans(serverId: string): Promise<ServerBan[]> {
  return request<ServerBan[]>(`/servers/${serverId}/bans`)
}

/** Bane o membro (vale também para quem já saiu); o motivo só quem gerencia vê. */
export function banMember(serverId: string, userId: string, reason?: string): Promise<void> {
  return request<void>(`/servers/${serverId}/bans`, { method: 'POST', body: JSON.stringify({ user_id: userId, reason: reason ?? '' }) })
}

export function unbanMember(serverId: string, userId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/bans/${userId}`, { method: 'DELETE' })
}
