// Cópia do desktop (frontend/.../features/personalNotes/lib/saveDraft.ts).
import { ApiError } from '../../../shared/api/client'
import { NOTES_COPY } from './copy'

/** Limites do servidor (personalnote.MaxNickname e MaxNote). */
export const MAX_FRIEND_NICKNAME = 32
export const MAX_NOTE = 500

export type SaveResult = 'unchanged' | 'saved' | 'failed'

/**
 * Grava o que foi digitado, se mudou: igual ao salvo (a não ser por espaço nas
 * pontas) não vai para o servidor.
 */
export async function saveDraft(
  draft: string | null,
  saved: string,
  save: (value: string) => Promise<void>,
  onError: (err: unknown) => void
): Promise<SaveResult> {
  if (draft === null || draft.trim() === saved.trim()) return 'unchanged'
  try {
    await save(draft)
    return 'saved'
  } catch (err) {
    onError(err)
    return 'failed'
  }
}

/** Aviso do erro ao salvar; os outros erros do servidor não têm texto para a pessoa. */
export function saveErrorText(err: unknown, fallback: string): string {
  return err instanceof ApiError && err.code === 'limit' ? NOTES_COPY.limit : fallback
}
