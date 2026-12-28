// Cópia do desktop (frontend/src/renderer/src/features/admin/api/envios/apoio.ts): mantenha os dois iguais.
import { request } from '../../../../shared/api/client'

/** Backend: internal/apoio, relatório do time (ADR 0098). Só leitura. */
export interface ApoioSupporter {
  user_id: string
  username: string
  display_name: string
  avatar_url: string
  position: number
  total_cents: number
  /** Quantos Pix aprovados. */
  donations: number
  first_at: string
  last_at: string
  /** Pediu para não aparecer nos ranks: a tela pública esconde, o time vê. */
  hidden: boolean
}

export interface ApoioReport {
  campaign: string
  ends_at: string | null
  closed: boolean
  closed_at: string | null
  total_cents: number
  supporters: ApoioSupporter[]
}

export function fetchApoioReport(): Promise<ApoioReport> {
  return request<ApoioReport>('/admin/apoio')
}
