import { request } from '../../../shared/api/client'

// Pontos no app: só a leitura do saldo e do extrato (a compra e os presentes ficam no desktop por enquanto).

export type EntryKind = 'recarga' | 'estorno' | 'estorno_desfeito' | 'disputa' | 'disputa_ganha' | 'gasto' | 'ajuste' | 'transferencia_enviada' | 'transferencia_recebida' | 'presente' | 'palpite_aposta' | 'palpite_premio' | 'palpite_devolucao' | 'palpite_excedente'

export interface CreditsPeer {
  id: string
  username: string
  display_name: string
}

export interface CreditsEntry {
  id: number
  kind: EntryKind
  /** Com sinal, do ponto de vista da pessoa. */
  amount_cents: number
  method: string
  description: string
  created_at: string
  /** Quem enviou, recebeu ou deu o presente; null = a conta saiu da Salinha. */
  peer?: CreditsPeer | null
  message?: string
  partial?: boolean
}

export interface CreditsView {
  enabled: boolean
  balance_cents: number
  entries: CreditsEntry[]
}

/** Tamanho da página do extrato (o do servidor). */
export const ENTRIES_PAGE = 20

export const fetchCredits = (): Promise<CreditsView> => request<CreditsView>('/creditos')

/** Extrato antes do lançamento `before` (0 = do começo). */
export async function fetchEntries(before: number): Promise<CreditsEntry[]> {
  const query = before > 0 ? `?antes=${before}` : ''
  const res = await request<{ entries: CreditsEntry[] | null }>(`/creditos/lancamentos${query}`)
  return res.entries ?? []
}
