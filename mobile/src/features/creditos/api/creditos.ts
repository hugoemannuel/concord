// Cópia do desktop (frontend/src/renderer/src/features/creditos/api/creditos.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/**
 * Backend: internal/creditos (docs/adr/0079). Valores sempre em centavos: o
 * app mostra pontos (R$ 1 = 1 ponto = 100 centavos).
 */
export type TopUpStatus = 'pending' | 'paid' | 'expired' | 'failed' | 'refunded' | 'disputed'

/** Motivo de não poder recarregar ("" = pode). */
export type CreditsBlocked = '' | 'bot' | 'guest' | 'email'

/** stripe: a página do Stripe (Pix e cartão, ou só cartão); stripe_pix: o Pix dentro do app. */
export type CreditsProvider = 'stripe' | 'stripe_pix' | 'nowpayments'

/** O meio que a pessoa escolhe na recarga. */
export type PayMethod = 'pix' | 'card' | 'crypto'

/** Só no Pix dentro do app: o "copia e cola" e o QR já como imagem (data URL; "" se faltou). */
export interface PixInfo {
  code: string
  qr: string
}

/** Só cripto: o que mandar, para onde e por qual rede. */
export interface PayInfo {
  amount: string
  currency: string
  address: string
  network: string
  memo: string
}

/**
 * Por que a recarga acabou sem pagar: 'partial' = chegou menos do que o
 * combinado (cripto: se deu, entrou o proporcional e ela fica paga);
 * 'canceled' = a pessoa cancelou.
 */
export type TopUpReason = '' | 'partial' | 'canceled'

export interface TopUp {
  id: string
  provider: CreditsProvider
  amount_cents: number
  status: TopUpStatus
  reason: TopUpReason
  method: string
  /** Quanto dela entrou no saldo (cripto que chegou a menos: o proporcional; ausente em servidor antigo). */
  credited_cents?: number
  /** A página do pagamento (no Pix dentro do app, a do Stripe com as instruções). */
  url: string
  pay?: PayInfo
  pix?: PixInfo
  expires_at: string
  created_at: string
  /** Presente: o amigo que ganha (ausente = recarga para mim). */
  gift_to?: string
  /** O nome de quem ganha (só na lista de pendentes). */
  gift_to_name?: string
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
  | 'palpite_aposta'
  | 'palpite_premio'
  | 'palpite_devolucao'
  | 'palpite_excedente'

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
  /** Mensagem do presente ("" = sem mensagem). */
  message?: string
  /** O crédito proporcional da cripto que chegou a menos. */
  partial?: boolean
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
  /** O mínimo de um envio do saldo (1 ponto). */
  transfer_min_cents?: number
  entries: CreditsEntry[]
  pending: TopUp[]
  /**
   * Cripto que chegou a menos nos últimos dias: as que falharam e as que
   * entraram pela metade (ausente em servidor antigo).
   */
  partial?: TopUp[]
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
  method: PayMethod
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

/** Cancela a própria recarga pendente; devolve como ficou (paga, se o dinheiro já tinha chegado). */
export function cancelTopUp(id: string): Promise<TopUp> {
  return request<TopUp>(`/creditos/recargas/${encodeURIComponent(id)}/cancelar`, {
    method: 'POST'
  })
}

/** Pontos do próprio saldo para um amigo (key: a mesma em toda tentativa do mesmo envio). */
export interface TransferInput {
  to_user_id: string
  amount_cents: number
  message: string
  key: string
}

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
