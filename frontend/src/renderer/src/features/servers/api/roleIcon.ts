import { request } from '../../../shared/api/client'
import { uploadTo } from '../../../shared/api/upload'
import type { Role } from '../lib/permissions'

// Ícone do cargo (ADR 0112): cada chamada devolve o cargo como ficou.

const path = (serverId: string, roleId: string): string =>
  `/servers/${serverId}/roles/${roleId}/icon`

/** Envia a imagem (já quadrada e reduzida). */
export function uploadRoleIcon(serverId: string, roleId: string, file: Blob): Promise<Role> {
  const files = [{ field: 'file', blob: file, filename: 'icone' }]
  return uploadTo<Role>(path(serverId, roleId), { files })
}

export function setRoleEmoji(serverId: string, roleId: string, emoji: string): Promise<Role> {
  return request<Role>(path(serverId, roleId), { method: 'PUT', body: JSON.stringify({ emoji }) })
}

export function removeRoleIcon(serverId: string, roleId: string): Promise<Role> {
  return request<Role>(path(serverId, roleId), { method: 'DELETE' })
}
