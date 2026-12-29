import { ApiError } from '../../../shared/api/client'

/** O mesmo limite do servidor (internal/gamesuggestion). */
export const MAX_SUGGESTION_LENGTH = 80

const SEND_ERROR = 'Não deu para enviar a sugestão. Tente de novo.'

/** O nome do jogo pronto para enviar, com os espaços juntos como o servidor faz; nulo quando vazio ou longo demais. */
export function normalizeSuggestion(text: string): string | null {
  const game = text.trim().replace(/\s+/g, ' ')
  return game && [...game].length <= MAX_SUGGESTION_LENGTH ? game : null
}

/** No limite de envios (429) vale a mensagem do servidor; o resto vira a genérica. */
export function suggestionErrorText(err: unknown): string {
  if (!(err instanceof ApiError) || err.status !== 429) return SEND_ERROR
  const text = err.message.charAt(0).toUpperCase() + err.message.slice(1)
  return text.endsWith('.') ? text : `${text}.`
}

/** Quando a sugestão chegou (ex.: "11/12, 10:05"). */
export function suggestionDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}
