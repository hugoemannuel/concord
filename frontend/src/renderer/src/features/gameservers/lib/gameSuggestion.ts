import { ApiError } from '../../../shared/api/client'

/** O nome do jogo, em caracteres (o mesmo limite do servidor). */
export const MAX_GAME = 80

export const SEND_ERROR = 'Não deu para enviar a sugestão. Tente de novo.'

export type SuggestionStatus = 'idle' | 'sending' | 'sent'

export interface SuggestionState {
  text: string
  status: SuggestionStatus
  error: string | null
}

/** Apara e junta os espaços, como o servidor faz. */
export function normalizeGame(text: string): string {
  return text.trim().split(/\s+/).filter(Boolean).join(' ')
}

/** Dá para enviar: tem texto dentro do limite e nenhum envio em andamento. */
export function canSendGame(text: string, status: SuggestionStatus): boolean {
  const game = normalizeGame(text)
  return status !== 'sending' && game !== '' && [...game].length <= MAX_GAME
}

/** O limite de envios tem mensagem própria do servidor (vira frase); o resto vira a padrão. */
export function suggestionError(err: unknown): string {
  if (!(err instanceof ApiError) || err.status !== 429) return SEND_ERROR
  const text = err.message.charAt(0).toUpperCase() + err.message.slice(1)
  return text.endsWith('.') ? text : `${text}.`
}

/** Envia e diz como a caixa fica: limpa e agradecida, ou com o erro (o texto fica). */
export async function sendResult(
  game: string,
  send: (game: string) => Promise<unknown>
): Promise<Partial<SuggestionState>> {
  try {
    await send(game)
    return { text: '', status: 'sent', error: null }
  } catch (err) {
    return { status: 'idle', error: suggestionError(err) }
  }
}

/** Quando a sugestão chegou, para a lista do time (ex.: "11/12, 10:05"). */
export function suggestionDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}
