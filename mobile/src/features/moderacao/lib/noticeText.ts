import type { NoticeView } from '../api/notices'
import { deadlineText } from './noticeLink'

export const MAX_EXPLANATION = 500

const ITEMS: Record<string, string> = {
  avatar: 'avatar',
  banner: 'banner',
  nota: 'nota',
  digitando: 'frase do “digitando”',
  bio: 'bio'
}

export const itemNames = (items: readonly string[]): string => items.map((i) => ITEMS[i] ?? i).join(', ')

/** Em que pé o aviso está, para quem o recebeu (como no desktop). */
export function noticeStatus(notice: NoticeView): string {
  if (notice.closed) return 'O time já finalizou este aviso.'
  if (notice.explanation) return 'Explicação enviada ao time.'
  if (!notice.can_explain) return 'Este aviso foi trocado por um mais novo.'
  return `Responda até ${deadlineText(notice.deadline)}.`
}

/** 409: outra pessoa do time finalizou ou a explicação já tinha ido. */
export function explainError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code
  if (code === 'already_answered') return 'Você já enviou sua explicação.'
  if (code === 'already_resolved') return 'O time já finalizou este aviso.'
  return 'Não foi possível enviar. Tente de novo.'
}
