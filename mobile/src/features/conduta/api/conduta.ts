// Adaptado do desktop (frontend/src/renderer/src/features/conduta/api/conduta.ts): as provas são arquivos do aparelho.
import { request } from '../../../shared/api/client'
import { uploadParts } from '../../../shared/api/upload'
import type { ProofImage } from '../lib/conductForm'

/** Registro de má conduta (backend: internal/conduta, ADR 0100). */
export type ConductAction = 'ban' | 'kick'

/** Um registro como a moderação de outro servidor vê ao analisar o pedido de entrada. */
export interface ConductHistoryEntry {
  id: string
  action: ConductAction
  reason: string
  created_at: string
  server_id: string
  server_name: string
  server_icon_url?: string | null
  proof_ids: string[]
}

/** Um registro como o servidor que registrou vê. */
export interface ServerConductRecord {
  id: string
  user_id: string
  username: string
  display_name: string
  avatar_url?: string | null
  action: ConductAction
  reason: string
  created_at: string
  /** O time ocultou: os outros servidores não veem mais. */
  hidden: boolean
  proof_ids: string[]
}

const base = (serverId: string): string => `/servers/${serverId}/conduta`

/** O endereço da imagem de prova (só abre com o token de quem pode ver). */
export const proofPath = (serverId: string, proofId: string): string => `${base(serverId)}/provas/${proofId}`

/** Bane ou expulsa por má conduta, com o motivo e as imagens de prova. */
export function reportConduct(serverId: string, action: ConductAction, userId: string, reason: string, proofs: ProofImage[]): Promise<{ id: string }> {
  return uploadParts<{ id: string }>(
    `${base(serverId)}/${action === 'ban' ? 'bans' : 'kicks'}`,
    proofs.map((file) => ({ field: 'proof', file })),
    { data: JSON.stringify({ user_id: userId, reason }) }
  )
}

export function listServerRecords(serverId: string): Promise<ServerConductRecord[]> {
  return request<ServerConductRecord[]>(base(serverId))
}

export function withdrawRecord(serverId: string, recordId: string): Promise<void> {
  return request<void>(`${base(serverId)}/${recordId}`, { method: 'DELETE' })
}

export function fetchRequestHistory(serverId: string, requestId: string): Promise<ConductHistoryEntry[]> {
  return request<ConductHistoryEntry[]>(`/servers/${serverId}/join-requests/${requestId}/conduta`)
}
