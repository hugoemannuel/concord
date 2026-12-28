// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/envios/comunicado.ts): mantenha os dois iguais.
import { ApiError } from '../../../../shared/api/client'
import type {
  ComunicadoAccount,
  ComunicadoEnvio,
  ComunicadoInput,
  ComunicadoProgress
} from '../../api/envios/comunicados'

/** O tamanho de uma mensagem do chat (message.MaxMessageLength), em letras. */
export const MAX_TEXT = 4000

/** A janela do repetido no servidor (comunicado.RepeatWindow). */
export const REPEAT_WINDOW_MINUTES = 10

export type ComunicadoAudience = 'all' | 'list'

/** O que a aba de comunicados está montando. */
export interface ComunicadoDraft {
  text: string
  /** O texto (aparado) que já foi "só para mim"; null: ainda não testou. */
  testedText: string | null
  audience: ComunicadoAudience
  picked: ComunicadoAccount[]
}

const letters = (text: string): number => [...text].length

/** Por que o texto não pode sair (nem no teste); null: pode. */
export function textProblem(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return 'Escreva o texto.'
  if (letters(trimmed) > MAX_TEXT) return `O texto passa de ${MAX_TEXT.toLocaleString('pt-BR')} letras.`
  return null
}

/** O texto atual é o que foi testado (o servidor confere o mesmo). */
export function isTested(d: Pick<ComunicadoDraft, 'text' | 'testedText'>): boolean {
  return d.testedText !== null && d.text.trim() === d.testedText
}

/** Por que o envio de verdade está travado; null: liberado. */
export function sendBlocker(d: ComunicadoDraft): string | null {
  const problem = textProblem(d.text)
  if (problem) return problem
  if (!isTested(d)) return 'Mande só para você antes de enviar.'
  if (d.audience === 'list' && d.picked.length === 0) return 'Escolha pelo menos uma pessoa.'
  return null
}

/**
 * O pedido do envio de verdade. O texto vai como está (o servidor apara, do
 * mesmo jeito que no teste); `accounts` é o número que a pessoa confirmou.
 */
export function buildInput(d: ComunicadoDraft, accounts: number): ComunicadoInput {
  const all = d.audience === 'all'
  return { text: d.text, all, to: all ? [] : d.picked.map((a) => a.id), confirm_repeat: false, expected: all ? accounts : 0 }
}

/** Repetir só com quem ficou sem receber. */
export function retryInput(text: string, failed: string[]): ComunicadoInput {
  return { text, all: false, to: failed, confirm_repeat: false, expected: 0 }
}

/** A trava do "todas as contas": digitar o número que vai receber. */
export function confirmMatches(typed: string, accounts: number): boolean {
  return accounts > 0 && typed.trim() === String(accounts)
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

export function audienceLabel(e: Pick<ComunicadoEnvio, 'all' | 'recipients'>): string {
  return e.all ? `Todas as contas (${e.recipients})` : plural(e.recipients, 'pessoa', 'pessoas')
}

export function authorLabel(e: Pick<ComunicadoEnvio, 'author' | 'via_vps'>): string {
  if (e.via_vps) return 'VPS'
  if (!e.author) return 'Conta apagada'
  return e.author.display_name || e.author.username
}

/** O resultado de uma linha do histórico; sendingId é o envio em andamento agora. */
export function resultLabel(e: ComunicadoEnvio, sendingId: string | null): string {
  if (!e.finished_at) return e.id === sendingId ? 'Enviando…' : 'Sem resultado: o servidor parou no meio'
  const got = plural(e.sent, 'recebeu', 'receberam')
  return e.failed.length === 0 ? got : `${got}, ${e.failed.length} sem receber`
}

export function progressPercent(p: Pick<ComunicadoProgress, 'recipients' | 'sent' | 'failed'>): number {
  if (p.recipients <= 0) return 0
  return Math.round(((p.sent + p.failed) / p.recipients) * 100)
}

const CODE_MESSAGES: Record<string, string> = {
  busy: 'Já tem um envio em andamento. Espere terminar.',
  not_tested: 'Mande só para você antes de enviar.',
  count_changed: 'O número de contas mudou desde que a aba abriu. Confira o novo número e confirme de novo.'
}

/** O erro de um envio como a aba mostra (o repetido tem confirmação própria). */
export function sendErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Não foi possível enviar. Confira a conexão e tente de novo.'
  if (err.status === 429) return 'Muitos envios seguidos. Espere um minuto.'
  if (err.code === 'invalid') return `O servidor recusou o pedido: ${err.message}.`
  return (err.code && CODE_MESSAGES[err.code]) || 'Não foi possível enviar. Tente de novo.'
}

/** O servidor pediu a confirmação do repetido (mesmo texto a todos há pouco). */
export function isRepeated(err: unknown): boolean {
  return err instanceof ApiError && err.code === 'repeated'
}
