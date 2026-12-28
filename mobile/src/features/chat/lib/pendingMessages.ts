import { ApiError } from '../../../shared/api/client'

// Porte do desktop (chat/lib/pendingMessages): mensagens que eu mandei e o servidor ainda não confirmou. Aparecem no
// fim do chat como "Enviando…" e, se a rede falhar, como "Não enviada". Puro: o pendingStore guarda a lista por sala.

export type PendingStatus = 'sending' | 'failed'

export interface PendingMessage {
  localId: string
  content: string
  replyToId: string | null
  /** Cargos mencionados: vão junto quando a pessoa tenta de novo. */
  mentionRoleIds: string[]
  status: PendingStatus
  /** Motivo da falha, em português (só em 'failed'). */
  error: string | null
}

export function updatePending(list: PendingMessage[], localId: string, patch: Partial<Pick<PendingMessage, 'status' | 'error'>>): PendingMessage[] {
  if (!list.some((p) => p.localId === localId)) return list
  return list.map((p) => (p.localId === localId ? { ...p, ...patch } : p))
}

export function removePending(list: PendingMessage[], localId: string): PendingMessage[] {
  return list.some((p) => p.localId === localId) ? list.filter((p) => p.localId !== localId) : list
}

/**
 * A mensagem chegou de verdade (evento do servidor) enquanto a pendente ainda esperava resposta ou tinha falhado por
 * tempo esgotado: o servidor gravou. Tira a mais antiga com o mesmo texto, para não ficar duplicada na tela nem ser
 * reenviada.
 */
export function settlePending(list: PendingMessage[], content: string): PendingMessage[] {
  const index = list.findIndex((p) => p.content === content.trim())
  return index === -1 ? list : [...list.slice(0, index), ...list.slice(index + 1)]
}

/** Por que a mensagem não foi, quando vale tentar de novo. */
export type RetryReason = 'no-connection' | 'restarting' | 'no-answer'

const REASON_BY_STATUS: Record<number, RetryReason> = { 0: 'no-answer', 502: 'restarting', 503: 'restarting', 504: 'restarting' }

/**
 * Falha que vale tentar de novo (rede caiu, sem resposta, servidor reiniciando): a mensagem fica na tela. As outras
 * (sem permissão, texto inválido) não melhoram tentando: null.
 */
export function retryReasonOf(err: unknown): RetryReason | null {
  // fetch() sem rede: TypeError ("Network request failed").
  if (err instanceof TypeError) return 'no-connection'
  return err instanceof ApiError ? (REASON_BY_STATUS[err.status] ?? null) : null
}

const RETRY_TEXT: Record<RetryReason, string> = {
  'no-connection': 'Sem conexão com o servidor.',
  restarting: 'O servidor está reiniciando. Tente de novo em instantes.',
  'no-answer': 'O servidor não respondeu a tempo.'
}

export const isRetryReason = (value: unknown): value is RetryReason => typeof value === 'string' && value in RETRY_TEXT

/** Texto da falha de envio que dá para tentar de novo. */
export function retryText(reason: RetryReason, online: boolean): string {
  return online ? RETRY_TEXT[reason] : 'Você está sem internet.'
}
