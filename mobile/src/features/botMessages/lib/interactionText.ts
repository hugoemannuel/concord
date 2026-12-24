// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/interactionText.ts): mantenha os dois iguais.
// Avisos de quando um bot não responde.
import { ApiError } from '../../../shared/api/client'

export const NO_ANSWER = 'O bot não respondeu.'
const NOT_SENT = 'Não deu para falar com o bot. Tente de novo.'

const REASONS: Record<string, string> = {
  timeout: NO_ANSWER,
  unavailable: 'O bot está fora do ar.',
  restarted: 'O servidor reiniciou no meio. Tente de novo.'
}

/** Motivo do interaction:failed. */
export const failureText = (reason: unknown): string => REASONS[String(reason)] ?? NO_ANSWER

/** Pedido recusado: o motivo do servidor; sem rede, o aviso comum. */
export const sendErrorText = (err: unknown): string =>
  err instanceof ApiError && err.status >= 400 && err.status < 500 && err.message
    ? err.message
    : NOT_SENT

/** Campo ou opção que o servidor recusou, com o motivo; null = o erro não é de um campo. */
export function invalidField(err: unknown): { name: string; message: string } | null {
  if (!(err instanceof ApiError) || err.code !== 'invalid_option') return null
  const name = err.body.option ?? err.body.field
  return typeof name === 'string' ? { name, message: err.message } : null
}
