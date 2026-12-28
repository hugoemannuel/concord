// Porte do desktop (frontend/src/renderer/src/features/admin/api/envios/comunicados.ts).
import { request } from '../../../../shared/api/client'

/** Backend: internal/comunicado, aba do painel (ADR 0098). DM do Salinha Bot. */
const PATH = '/admin/comunicados'

export interface ComunicadoAccount {
  id: string
  username: string
  display_name: string
  avatar_url: string
}

export interface ComunicadoAuthor {
  id: string
  username: string
  display_name: string
}

/** Uma linha do histórico. finished_at null fora de andamento: o servidor parou no meio. */
export interface ComunicadoEnvio {
  id: string
  /** null: pela VPS (via_vps) ou conta apagada. */
  author: ComunicadoAuthor | null
  via_vps: boolean
  text: string
  all: boolean
  recipients: number
  sent: number
  failed: string[]
  started_at: string
  finished_at: string | null
}

export interface ComunicadoProgress {
  id: string
  all: boolean
  test: boolean
  recipients: number
  sent: number
  failed: number
  started_at: string
}

export interface ComunicadosOverview {
  /** Quantas contas "todas as contas" alcança agora. */
  accounts: number
  sending: ComunicadoProgress | null
  history: ComunicadoEnvio[]
}

export interface ComunicadoResult {
  sent: number
  failed: string[]
}

export interface ComunicadoInput {
  text: string
  all: boolean
  to: string[]
  /** Manda mesmo com o mesmo texto enviado a todas as contas há pouco. */
  confirm_repeat: boolean
  /** Para todas as contas: o número confirmado na tela (o servidor confere); 0 não confere. */
  expected: number
}

export function fetchComunicados(): Promise<ComunicadosOverview> {
  return request<ComunicadosOverview>(PATH)
}

export async function fetchComunicadoProgress(): Promise<ComunicadoProgress | null> {
  return (await request<{ sending: ComunicadoProgress | null }>(`${PATH}/andamento`)).sending
}

export async function searchComunicadoAccounts(q: string): Promise<ComunicadoAccount[]> {
  return (await request<{ accounts: ComunicadoAccount[] }>(`${PATH}/contas?q=${encodeURIComponent(q)}`)).accounts
}

/** "Mandar só para mim": vai para a DM de quem está logado. */
export function sendComunicadoTest(text: string): Promise<ComunicadoResult> {
  return request<ComunicadoResult>(`${PATH}/teste`, { method: 'POST', body: JSON.stringify({ text }) })
}

/**
 * O servidor só responde depois da última DM. Aqui o pedido desiste em 15 s (ou
 * quando a rede do celular cai), mas o envio segue lá: quem chama acompanha (lib/envios/followSend).
 */
export function sendComunicado(input: ComunicadoInput): Promise<ComunicadoResult> {
  return request<ComunicadoResult>(PATH, { method: 'POST', body: JSON.stringify(input) })
}
