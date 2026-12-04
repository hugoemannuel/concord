import { request } from '../../../shared/api/client'
import type { Role } from '../lib/permissions'

/** Os cargos do servidor com as permissões (para calcular o que a pessoa pode em cada canal). */
export function listServerRoles(serverId: string): Promise<Role[]> {
  return request<Role[]>(`/servers/${encodeURIComponent(serverId)}/roles`)
}
