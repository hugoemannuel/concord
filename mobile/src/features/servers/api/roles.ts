import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import type { Role } from '../lib/permissions'
import type { RoleColorStyle } from '../lib/roleLook'

/** Os cargos do servidor com as permissões (para calcular o que a pessoa pode em cada canal). */
export function listServerRoles(serverId: string): Promise<Role[]> {
  return request<Role[]>(`/servers/${encodeURIComponent(serverId)}/roles`)
}

// Daqui para baixo, cópia de frontend/.../servers/api/roles.ts: mantenha iguais.
/** Campos editáveis de um cargo; o que não vai não muda. */
export interface RoleInput {
  name?: string
  /** Cor RGB (0xRRGGBB). */
  color?: number
  /** Tira a cor do cargo. */
  clear_color?: boolean
  /** Sem ele, `color` deixa o cargo com a cor lisa. */
  color_style?: RoleColorStyle
  /** A segunda cor do degradê. */
  color_secondary?: number
  hoist?: boolean
  /** Qualquer pessoa pode mencionar o cargo no chat. */
  mentionable?: boolean
  /** Novos membros recebem este cargo ao entrar. */
  auto_assign?: boolean
  permissions?: number
}

export function createRole(serverId: string, input: RoleInput): Promise<Role> {
  return request<Role>(`/servers/${serverId}/roles`, {
    method: 'POST',
    body: JSON.stringify(input)
  })
}

export function updateRole(serverId: string, roleId: string, input: RoleInput): Promise<Role> {
  return request<Role>(`/servers/${serverId}/roles/${roleId}`, {
    method: 'PATCH',
    body: JSON.stringify(input)
  })
}

/** A imagem ao lado do nome de quem tem o cargo (já quadrada e reduzida). */
export function uploadRoleIcon(serverId: string, roleId: string, file: UploadFile): Promise<Role> {
  return uploadFile<Role>(`/servers/${serverId}/roles/${roleId}/icon`, file)
}

/** O emoji ao lado do nome de quem tem o cargo. */
export function setRoleEmoji(serverId: string, roleId: string, emoji: string): Promise<Role> {
  return request<Role>(`/servers/${serverId}/roles/${roleId}/icon`, { method: 'PUT', body: JSON.stringify({ emoji }) })
}

export function removeRoleIcon(serverId: string, roleId: string): Promise<Role> {
  return request<Role>(`/servers/${serverId}/roles/${roleId}/icon`, { method: 'DELETE' })
}

export function deleteRole(serverId: string, roleId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/roles/${roleId}`, { method: 'DELETE' })
}

/** Nova ordem dos cargos (sem o @everyone), do mais alto para o mais baixo. */
export function reorderRoles(serverId: string, roleIds: string[]): Promise<Role[]> {
  return request<Role[]>(`/servers/${serverId}/roles/order`, {
    method: 'PUT',
    body: JSON.stringify({ role_ids: roleIds })
  })
}

export function addMemberRole(
  serverId: string,
  userId: string,
  roleId: string
): Promise<{ user_id: string; role_ids: string[] }> {
  return request(`/servers/${serverId}/members/${userId}/roles/${roleId}`, { method: 'PUT' })
}

export function removeMemberRole(
  serverId: string,
  userId: string,
  roleId: string
): Promise<{ user_id: string; role_ids: string[] }> {
  return request(`/servers/${serverId}/members/${userId}/roles/${roleId}`, { method: 'DELETE' })
}
