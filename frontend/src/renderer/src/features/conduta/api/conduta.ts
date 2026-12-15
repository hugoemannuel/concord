import { ApiError, refreshTokens, request } from '../../../shared/api/client'
import { uploadTo } from '../../../shared/api/upload'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useAuthStore } from '../../auth/store/authStore'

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

/** Bane ou expulsa por má conduta, com o motivo e as imagens de prova. */
export function reportConduct(
  serverId: string,
  action: ConductAction,
  userId: string,
  reason: string,
  proofs: File[]
): Promise<{ id: string }> {
  return uploadTo<{ id: string }>(`${base(serverId)}/${action === 'ban' ? 'bans' : 'kicks'}`, {
    fields: { data: JSON.stringify({ user_id: userId, reason }) },
    files: proofs.map((blob) => ({ field: 'proof', blob, filename: blob.name || 'prova' }))
  })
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

export interface ProofDeps {
  baseUrl: string
  token: () => string | null
  refresh: (failed: string | null) => Promise<boolean>
  fetch: (url: string, init: RequestInit) => Promise<Response>
}

const PROOF_DEPS: ProofDeps = {
  baseUrl: API_BASE_URL,
  token: () => useAuthStore.getState().accessToken,
  refresh: (failed) => refreshTokens(failed),
  fetch: (url, init) => fetch(url, init)
}

/**
 * Baixa a imagem de prova com o token (não há URL pública: o servidor confere
 * quem pode ver). Token vencido (401): renova e tenta uma vez.
 */
export async function fetchProof(serverId: string, proofId: string, deps: ProofDeps = PROOF_DEPS): Promise<Blob> {
  const url = `${deps.baseUrl}${base(serverId)}/provas/${proofId}`
  const get = (token: string | null): Promise<Response> =>
    deps.fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  const token = deps.token()
  let res = await get(token)
  if (res.status === 401 && (await deps.refresh(token))) res = await get(deps.token())
  if (!res.ok) throw new ApiError(res.status, 'prova indisponível')
  return res.blob()
}
