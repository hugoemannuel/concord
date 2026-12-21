// Cópia do desktop (frontend/.../features/personalNotes/lib/saveDraft.ts).
import { ApiError } from '../../../shared/api/client'
import { NOTES_COPY } from './copy'

/** Limites do servidor (personalnote.MaxNickname e MaxNote). */
export const MAX_FRIEND_NICKNAME = 32
export const MAX_NOTE = 500

/** Aviso do erro ao salvar; os outros erros do servidor não têm texto para a pessoa. */
export function saveErrorText(err: unknown, fallback: string): string {
  return err instanceof ApiError && err.code === 'limit' ? NOTES_COPY.limit : fallback
}
