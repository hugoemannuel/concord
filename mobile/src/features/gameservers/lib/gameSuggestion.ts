import { ApiError } from '../../../shared/api/client'

/** O mesmo limite do servidor (internal/gamesuggestion). */
export const MAX_SUGGESTION_LENGTH = 80

const SEND_ERROR = 'Não deu para enviar a sugestão. Tente de novo.'
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** O nome do jogo pronto para enviar; nulo quando vazio ou longo demais. */
export function normalizeSuggestion(text: string): string | null {
  const game = text.trim()
  return game && game.length <= MAX_SUGGESTION_LENGTH ? game : null
}

/** No limite de envios (429) vale a mensagem do servidor; o resto vira a genérica. */
export function suggestionErrorText(err: unknown): string {
  if (!(err instanceof ApiError) || err.status !== 429) return SEND_ERROR
  const text = err.message.charAt(0).toUpperCase() + err.message.slice(1)
  return text.endsWith('.') ? text : `${text}.`
}

/** Quando a sugestão chegou, curto (ex.: 10/12/2026, 12:04). */
export function suggestionWhen(iso: string): string {
  return dateFormat.format(new Date(iso))
}
