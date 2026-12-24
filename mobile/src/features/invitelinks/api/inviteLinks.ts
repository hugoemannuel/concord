// Cópia do desktop (frontend/src/renderer/src/features/invitelinks/api/inviteLinks.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

// Link próprio do servidor e convites com validade (backend/internal/invitelink).

/** O link próprio (/convite/turma-da-bia); name vazio = o servidor não tem. */
export interface InviteName {
  name: string
  /** Quantas trocas ainda cabem hoje. */
  changes_left: number
  /** Quando dá para trocar de novo (só com changes_left 0). */
  retry_at?: string | null
}

export interface InviteNameCheck {
  name: string
  available: boolean
  reason?: 'invalid' | 'reserved' | 'taken'
}

export interface InviteLink {
  id: string
  code: string
  created_by: string
  creator_name: string
  /** 0 = sem limite. */
  max_uses: number
  uses: number
  /** null = não vence. */
  expires_at: string | null
  created_at: string
}

export interface InviteLinkOptions {
  /** Segundos; 0 = nunca vence. */
  expires_in: number
  max_uses: number
}

const nameUrl = (serverId: string): string => `/servers/${serverId}/invite-name`
const linksUrl = (serverId: string): string => `/servers/${serverId}/invite-links`

export function getInviteName(serverId: string): Promise<InviteName> {
  return request<InviteName>(nameUrl(serverId))
}

export function checkInviteName(serverId: string, name: string): Promise<InviteNameCheck> {
  return request<InviteNameCheck>(`${nameUrl(serverId)}/check?name=${encodeURIComponent(name)}`)
}

export function setInviteName(serverId: string, name: string): Promise<InviteName> {
  return request<InviteName>(nameUrl(serverId), { method: 'PUT', body: JSON.stringify({ name }) })
}

export function clearInviteName(serverId: string): Promise<InviteName> {
  return request<InviteName>(nameUrl(serverId), { method: 'DELETE' })
}

/** Os convites ativos: todos (quem gerencia) ou só os meus. */
export function listInviteLinks(serverId: string, mine: boolean): Promise<InviteLink[]> {
  return request<InviteLink[]>(`${linksUrl(serverId)}${mine ? '?mine=1' : ''}`)
}

export function createInviteLink(serverId: string, options: InviteLinkOptions): Promise<InviteLink> {
  return request<InviteLink>(linksUrl(serverId), { method: 'POST', body: JSON.stringify(options) })
}

export function deleteInviteLink(serverId: string, linkId: string): Promise<void> {
  return request<void>(`${linksUrl(serverId)}/${linkId}`, { method: 'DELETE' })
}
