// Cópia do desktop (frontend/src/renderer/src/features/oficial/api/officialServer.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

// O servidor oficial da Salinha (backend/internal/oficial, ADR 0143).

export interface OfficialServer {
  server_id: string
  name: string
  icon_url: string | null
  member_count: number
  level: number
  is_member: boolean
  /** Estou nele e ainda não respondi à janela da primeira abertura. */
  intro_pending: boolean
}

interface Reply {
  /** null: este servidor da Salinha não tem um oficial. */
  server: OfficialServer | null
}

export async function getOfficialServer(): Promise<OfficialServer | null> {
  return (await request<Reply>('/official-server')).server
}

/** Voltar para o servidor. */
export async function joinOfficialServer(): Promise<OfficialServer | null> {
  return (await request<Reply>('/official-server/join', { method: 'POST' })).server
}

/** A resposta à janela: continuar ou sair. */
export async function answerOfficialIntro(stay: boolean): Promise<OfficialServer | null> {
  return (await request<Reply>('/official-server/intro', { method: 'POST', body: JSON.stringify({ stay }) })).server
}
