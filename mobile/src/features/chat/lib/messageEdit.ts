import { ApiError } from '../../../shared/api/client'
import { permissionError } from '../../servers/lib/permissions'
import type { Message } from '../api/messages'
import { retryReasonOf, retryText } from './pendingMessages'

// Porte do desktop (chat/lib/messageEdit e editSave): editar a própria mensagem, só texto comum.

/** Dá para editar? Sua mensagem, que não é do sistema, enquete, convite para a call nem só figurinha. */
export function canEditMessage(message: Message, meId: string | null | undefined): boolean {
  if (!meId || message.author_id !== meId) return false
  // A encaminhada é a foto da original: o texto não é de quem encaminhou.
  if (message.system_kind || message.poll || message.call_invite || message.forwarded_from) return false
  return !message.sticker_id || Boolean(message.content)
}

/** A mensagem tem anexo, figurinha ou GIF (então pode ficar sem texto)? */
export function hasMedia(message: Message): boolean {
  return Boolean(message.attachments?.length || message.sticker_id || message.gif_url)
}

export type EditPlan = { kind: 'unchanged' } | { kind: 'empty' } | { kind: 'save'; content: string }

/** O que fazer ao salvar: texto igual (aparado) só fecha; vazio só vale em mensagem com anexo; senão salva aparado. */
export function editPlan(message: Message, draft: string): EditPlan {
  const content = draft.trim()
  if (content === message.content.trim()) return { kind: 'unchanged' }
  if (!content && !hasMedia(message)) return { kind: 'empty' }
  return { kind: 'save', content }
}

export const EMPTY_EDIT = 'A mensagem não pode ficar vazia.'

const EDIT_ERRORS: Record<string, string> = {
  'content is too long': 'A mensagem passou do limite de caracteres.',
  'content is required': EMPTY_EDIT,
  'this message cannot be edited': 'Essa mensagem não pode ser editada.'
}

function apiEditError(err: ApiError): string | undefined {
  if (err.code === 'not_author') return 'Só quem escreveu a mensagem pode editar.'
  if (err.status === 404) return 'Essa mensagem não existe mais.'
  if (err.status === 400 && EDIT_ERRORS[err.message]) return EDIT_ERRORS[err.message]
  return permissionError(err.code, '') || undefined
}

/** Aviso para uma edição que falhou. */
export function editErrorMessage(err: unknown): string {
  const retry = retryReasonOf(err)
  if (retry) return retryText(retry, true)
  return (err instanceof ApiError ? apiEditError(err) : undefined) ?? 'Falha ao editar mensagem.'
}
