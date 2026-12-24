import { request } from '../../../shared/api/client'

/** Backend: internal/oauth (docs/adr/0130). Uma IA (ou programa) ligada à conta. */
export interface Connection {
  id: string
  client_name: string
  /** Domínio conferido; vazio = ninguém garante quem é. */
  client_host: string
  scopes: string[]
  created_at: string
  last_used_at: string
}

export interface ConnectionsView {
  mcp_url: string
  connections: Connection[]
}

export function fetchConnections(): Promise<ConnectionsView> {
  return request<ConnectionsView>('/oauth/connections')
}

export function deleteConnection(id: string): Promise<void> {
  return request<void>(`/oauth/connections/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
