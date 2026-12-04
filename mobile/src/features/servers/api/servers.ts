import { request } from '../../../shared/api/client'

export interface Server {
  id: string
  name: string
  icon_url?: string
  owner_id: string
  primary_channel_id?: string | null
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
