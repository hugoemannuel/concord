// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/api/joinRequests.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** O que eu posso fazer com o pedido de entrada (backend: internal/joinrequest). */
export type JoinState = 'none' | 'pending' | 'declined' | 'member' | 'banned' | 'unavailable'

export interface JoinStatus {
  state: JoinState
  /** Recusado: quando dá para pedir de novo (ISO). */
  retry_at?: string
}

/** Um pedido pendente, como a administração vê. */
export interface PendingJoinRequest {
  id: string
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  created_at: string
  /** Registros de má conduta visíveis da pessoa (ADR 0100; servidor antigo não manda). */
  conduct_records?: number
}

const mine = (serverId: string): string => `/servers/${serverId}/join-request`
const list = (serverId: string): string => `/servers/${serverId}/join-requests`

export function fetchJoinStatus(serverId: string): Promise<JoinStatus> {
  return request<JoinStatus>(mine(serverId))
}

export function sendJoinRequest(serverId: string): Promise<JoinStatus> {
  return request<JoinStatus>(mine(serverId), { method: 'POST' })
}

export function cancelJoinRequest(serverId: string): Promise<void> {
  return request<void>(mine(serverId), { method: 'DELETE' })
}

export function fetchPendingRequests(serverId: string): Promise<PendingJoinRequest[]> {
  return request<PendingJoinRequest[]>(list(serverId))
}

/** {servidor: pedidos esperando}, só dos servidores que eu gerencio. */
export function fetchPendingCounts(): Promise<Record<string, number>> {
  return request<Record<string, number>>('/join-requests/counts')
}

export function approveJoinRequest(serverId: string, requestId: string): Promise<void> {
  return request<void>(`${list(serverId)}/${requestId}/approve`, { method: 'POST' })
}

export function declineJoinRequest(serverId: string, requestId: string): Promise<void> {
  return request<void>(`${list(serverId)}/${requestId}/decline`, { method: 'POST' })
}
