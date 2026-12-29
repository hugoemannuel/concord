import { ApiError } from '../../../shared/api/client'
import { ttsErrorMessage } from '../../tts/lib/ttsCommand'
import { retryReasonOf, type RetryReason } from './pendingMessages'
import { slowmodeErrorText } from './slowmode'

/**
 * Como terminou um envio do campo de mensagem. 'kept': a rede falhou e a mensagem ficou no chat como "Não enviada",
 * com "Tentar de novo". `notice`: o servidor recusou por um motivo que tem texto próprio.
 */
export type SendOutcome = 'ok' | 'kept' | 'empty' | 'forbidden' | 'error' | RetryReason | { slowmode: number } | { notice: string }

const SEND_FAILED = 'Não foi possível enviar. Tente de novo.'

const REFUSED: Record<string, string> = {
  blocked: 'Você não pode enviar mensagens para essa pessoa.',
  bot_conversation: 'Essa conversa é só de leitura.'
}

/** A recusa que tem texto próprio: bloqueio, /tts ou anexo que venceu. */
function refusalText(err: ApiError): string | null {
  if (err.status === 400 && err.message === 'invalid attachment') return 'Um dos arquivos expirou; anexe de novo.'
  return REFUSED[err.code ?? ''] ?? ttsErrorMessage(err.code, err.body)
}

function apiOutcome(err: ApiError): SendOutcome {
  if (err.code === 'slowmode') return { slowmode: Number(err.body.retry_after) || 1 }
  const notice = refusalText(err)
  if (notice) return { notice }
  return err.status === 403 ? 'forbidden' : 'error'
}

/** Erro do envio → resultado: 403 sem permissão, 429 do modo lento (com a espera em s), rede (vale tentar de novo). */
export function sendOutcomeOf(err: unknown): SendOutcome {
  return retryReasonOf(err) ?? (err instanceof ApiError ? apiOutcome(err) : 'error')
}

/** O campo não precisa devolver nada: a mensagem foi, ficou no chat ou não havia o que mandar. */
export const isSettled = (outcome: SendOutcome): boolean => outcome === 'ok' || outcome === 'kept' || outcome === 'empty'

/** Aviso embaixo do campo (null = nada a avisar). O do 403 vem de quem abre o chat; `failed`, de quem manda GIF ou figurinha. */
export function sendNotice(outcome: SendOutcome, forbiddenNotice?: string, failed = SEND_FAILED): string | null {
  if (isSettled(outcome)) return null
  if (typeof outcome === 'object') return 'notice' in outcome ? outcome.notice : slowmodeErrorText(outcome.slowmode)
  if (outcome === 'forbidden') return forbiddenNotice ?? failed
  return failed
}
