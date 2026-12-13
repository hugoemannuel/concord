// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/lib/purgeErrors.ts): mantenha os dois iguais.
import { ApiError } from '../../../shared/api/client'

// Tradução dos erros do POST /users/me/message-purge.

export type PurgeFailure =
  | { kind: 'message'; message: string }
  /** Já tem uma limpeza em andamento: a janela vai para o progresso. */
  | { kind: 'running' }
  /** O alcance ficou vazio entre a contagem e o envio: refaz a contagem. */
  | { kind: 'empty' }

const message = (text: string): PurgeFailure => ({ kind: 'message', message: text })

const BY_CODE: Record<string, PurgeFailure> = {
  wrong_password: message('Senha incorreta.'),
  purge_running: { kind: 'running' },
  empty_scope: { kind: 'empty' }
}

export function purgeFailure(err: unknown): PurgeFailure {
  if (!(err instanceof ApiError)) return message('Não foi possível apagar as mensagens. Tente de novo.')
  if (err.code && BY_CODE[err.code]) return BY_CODE[err.code]
  if (err.status === 429) return message('Muitas tentativas. Espere alguns minutos e tente de novo.')
  return message('Não foi possível apagar as mensagens. Tente de novo.')
}

export const RUNNING = 'Já tem uma limpeza em andamento.'

/** O que a janela mostra; null = nada (alcance vazio só refaz a contagem). */
export function failureText(f: PurgeFailure): string | null {
  if (f.kind === 'message') return f.message
  return f.kind === 'running' ? RUNNING : null
}
