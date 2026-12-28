// Cópia do desktop (frontend/src/renderer/src/shared/lib/serverErrorText.ts): mantenha os dois iguais.
import { ApiError } from '../api/client'

/** O que o cliente escreve quando o servidor não mandou frase nenhuma. */
const NO_TEXT = 'Request failed'

/** O servidor recusou o que a pessoa fez, e não a sessão dela? */
function refusal(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 401
}

/**
 * Erro para mostrar na tela: a frase do servidor quando ele recusou o pedido
 * (4xx), com maiúscula e ponto; em rede fora, tempo esgotado ou erro dele, o
 * texto da tela.
 */
export function serverErrorText(err: unknown, fallback: string): string {
  if (!refusal(err) || !err.message || err.message === NO_TEXT) return fallback
  const text = err.message[0].toUpperCase() + err.message.slice(1)
  return /[.!?…]$/.test(text) ? text : `${text}.`
}
