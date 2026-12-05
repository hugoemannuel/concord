import { request } from '../../../shared/api/client'

/** Backend: internal/creditos (docs/adr/0079). Valores sempre em centavos de real. */
export type TopUpStatus = 'pending' | 'paid' | 'expired' | 'failed' | 'refunded' | 'disputed'

/** Motivo de não poder recarregar ("" = pode). */
export type CreditsBlocked = '' | 'bot' | 'guest' | 'email'

export type CreditsProvider = 'stripe' | 'nowpayments'

/** Só cripto: o que mandar, para onde e por qual rede. */
export interface PayInfo {
  amount: string
  currency: string
  address: string
  network: string
  memo: string
}

/** Por que a recarga falhou: 'partial' = chegou menos do que o combinado (cripto). */
export type TopUpReason = '' | 'partial'

export interface TopUp {
  id: string
  provider: CreditsProvider
  amount_cents: number
  status: TopUpStatus
  reason: TopUpReason
  method: string
  url: string
  pay?: PayInfo
  expires_at: string
  created_at: string
  /** Presente: o amigo que ganha (ausente = recarga para mim). */
  gift_to?: string
}

export type EntryKind =
  | 'recarga'
  | 'estorno'
  | 'estorno_desfeito'
  | 'disputa'
  | 'disputa_ganha'
  | 'gasto'
  | 'ajuste'
  | 'transferencia_enviada'
  | 'transferencia_recebida'
  | 'presente'

/** A outra pessoa de um presente (enviado do saldo ou comprado). */
export interface CreditsPeer {
  id: string
  username: string
  display_name: string
  /** A foto (para o aviso de presente); ausente em servidor antigo. */
  avatar_url?: string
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
  /** Mensagem da transferência ("" = sem mensagem). */
  message?: string
}

export interface CreditsView {
  enabled: boolean
  providers: { stripe: boolean; crypto: boolean }
  can_top_up: boolean
  blocked: CreditsBlocked
  balance_cents: number
  min_cents: number
  max_cents: number
  presets: number[]
  /** Mínimo de uma transferência (R$ 1). */
  transfer_min_cents?: number
  entries: CreditsEntry[]
  pending: TopUp[]
}

export interface Coin {
  code: string
  label: string
  network: string
  min_cents: number
}

export const CREDITS_BALANCE = 'creditos:saldo'
export const CREDITS_TOPUP = 'creditos:recarga'
/** Um presente chegou (só para quem ganhou): o lançamento como o extrato o mostra. */
export const CREDITS_GIFT = 'creditos:presente'

/** Tamanho da página do extrato (o do servidor). */
export const ENTRIES_PAGE = 20

export function fetchCredits(): Promise<CreditsView> {
  return request<CreditsView>('/creditos')
}

/** Extrato antes do lançamento `before` (0 = do começo). */
export async function fetchEntries(before: number): Promise<CreditsEntry[]> {
  const query = before > 0 ? `?antes=${before}` : ''
  const res = await request<{ entries: CreditsEntry[] | null }>(`/creditos/lancamentos${query}`)
  return res.entries ?? []
}

export async function fetchCoins(): Promise<Coin[]> {
  const res = await request<{ coins: Coin[] | null }>('/creditos/cripto/moedas')
  return res.coins ?? []
}

export function createTopUp(input: {
  amount_cents: number
  provider: CreditsProvider
  coin?: string
  gift_to?: string
  /** Mensagem opcional do presente (até 80 caracteres). */
  message?: string
}): Promise<TopUp> {
  return request<TopUp>('/creditos/recargas', { method: 'POST', body: JSON.stringify(input) })
}

export function fetchTopUp(id: string): Promise<TopUp> {
  return request<TopUp>(`/creditos/recargas/${encodeURIComponent(id)}`)
}

/** Presentes recebidos que a pessoa ainda não viu (o mais novo primeiro). */
export async function fetchUnseenGifts(): Promise<CreditsEntry[]> {
  const res = await request<{ gifts: CreditsEntry[] | null }>('/creditos/presentes/novos')
  return res.gifts ?? []
}

/** A pessoa fechou a janela com esses presentes: não aparecem de novo. */
export async function markGiftsSeen(ids: number[]): Promise<void> {
  await request<void>('/creditos/presentes/vistos', {
    method: 'POST',
    body: JSON.stringify({ ids })
  })
}

export interface TransferInput {
  to_user_id: string
  amount_cents: number
  message: string
  /** Gerada pelo app: repetir o envio com a mesma chave não move duas vezes. */
  key: string
}

/** O lançamento de quem enviou e o saldo dele depois. */
export interface TransferResult {
  entry: CreditsEntry
  balance_cents: number
}

export function createTransfer(input: TransferInput): Promise<TransferResult> {
  return request<TransferResult>('/creditos/transferencias', {
    method: 'POST',
    body: JSON.stringify(input)
  })
}
