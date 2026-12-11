import { ApiError, request } from '../../../shared/api/client'

/** Backend: internal/apoio. Uma linha do ranking: sem valor. */
export interface ApoioRankEntry {
  user_id: string
  username: string
  display_name: string
  avatar_url: string
  position: number
  /** Desligou "Aparecer nos ranks": vem sem id, nome e foto (Pessoa oculta). */
  hidden?: boolean
}

/** Motivo de não poder apoiar ("" = pode). */
export type ApoioBlocked = '' | 'email' | 'guest' | 'bot'

export interface ApoioView {
  open: boolean
  closed: boolean
  ends_at: string | null
  top: ApoioRankEntry[]
  my_position: number
  /** Só a própria soma; a dos outros nunca vem. */
  my_total_cents: number
  can_donate: boolean
  blocked: ApoioBlocked
}

export type ApoioChargeStatus = 'pending' | 'approved' | 'refunded' | 'expired'

export interface ApoioCharge {
  id: string
  amount_cents: number
  qr_code: string
  qr_base64: string
  expires_at: string
  status: ApoioChargeStatus
  position: number
}

export const APOIO_UPDATE = 'apoio:update'
export const APOIO_PAID = 'apoio:paid'

/** A campanha; null quando não há nenhuma ligada. */
export async function fetchApoio(): Promise<ApoioView | null> {
  try {
    return await request<ApoioView>('/apoio')
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

export function createDonation(amountCents: number): Promise<ApoioCharge> {
  return request<ApoioCharge>('/apoio/doacoes', { method: 'POST', body: JSON.stringify({ amount_cents: amountCents }) })
}

export function fetchDonation(id: string): Promise<ApoioCharge> {
  return request<ApoioCharge>(`/apoio/doacoes/${encodeURIComponent(id)}`)
}
