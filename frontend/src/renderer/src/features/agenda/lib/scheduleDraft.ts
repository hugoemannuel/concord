import { parseTTSCommand } from '../../tts/lib/ttsCommand'
import type { NewScheduledMessage } from '../api/agenda'

/** O que está no campo de mensagem, para agendar. */
export interface ScheduleDraft {
  room: string
  text: string
  /** Há arquivo no rascunho (subindo ou pronto). */
  hasFiles: boolean
  replyToId: string | null
  mentionRoleIds: string[]
}

/** Por que o rascunho não pode ser agendado; null = pode. */
export function scheduleBlock(draft: Pick<ScheduleDraft, 'text' | 'hasFiles'>): string | null {
  if (draft.hasFiles) {
    return 'Não dá para agendar com arquivo: o que é anexado e não é enviado some em 24 horas.'
  }
  if (parseTTSCommand(draft.text) !== null) return 'O /tts não pode ser agendado.'
  return null
}

/** O pedido de agendar a partir do rascunho. A sala é `channel:<id>` ou `conversation:<id>`. */
export function scheduleRequest(draft: ScheduleDraft, sendAt: Date): NewScheduledMessage {
  const [kind, id] = draft.room.split(':')
  return {
    ...(kind === 'channel' ? { channel_id: id } : { conversation_id: id }),
    content: draft.text.trim(),
    ...(draft.replyToId ? { reply_to_id: draft.replyToId } : {}),
    ...(draft.mentionRoleIds.length > 0 ? { mention_role_ids: draft.mentionRoleIds } : {}),
    send_at: sendAt.toISOString()
  }
}
