import { showToast } from '../../../shared/store/toastStore'
import { parseTTSCommand } from '../../tts/lib/ttsCommand'
import type { NewScheduledMessage } from '../api/agenda'
import { useScheduledActions } from './useAgendaActions'

export interface ScheduleDraftInput {
  /** `channel:<id>` ou `conversation:<id>`. */
  room: string
  text: string
  hasFiles: boolean
  replyToId: string | null
  roleIdsFor: (text: string) => string[]
  /** Agendou: o campo esvazia. */
  onScheduled: () => void
}

/** Por que o que está no campo não pode ser agendado; null = pode. */
export function scheduleBlock({ text, hasFiles }: Pick<ScheduleDraftInput, 'text' | 'hasFiles'>): string | null {
  if (hasFiles) return 'Não dá para agendar com arquivo: o que é anexado e não é enviado some em 24 horas.'
  if (parseTTSCommand(text) !== null) return 'O /tts não pode ser agendado.'
  return text.trim() ? null : 'Escreva a mensagem antes de escolher quando enviar.'
}

export function draftRequest({ room, text, replyToId, roleIdsFor }: ScheduleDraftInput): Omit<NewScheduledMessage, 'send_at'> {
  const [kind, id] = room.split(':')
  const roles = roleIdsFor(text)
  return {
    ...(kind === 'channel' ? { channel_id: id } : { conversation_id: id }),
    content: text.trim(),
    ...(replyToId ? { reply_to_id: replyToId } : {}),
    ...(roles.length ? { mention_role_ids: roles } : {})
  }
}

export interface ScheduleDraft {
  text: string
  busy: boolean
  /** Pode abrir a folha do horário? Se não, já avisa por quê. */
  allowed: () => boolean
  schedule: (at: Date) => Promise<boolean>
}

/** "Enviar depois" do campo de envio. */
export function useScheduleDraft(input: ScheduleDraftInput): ScheduleDraft {
  const { busy, create } = useScheduledActions()
  return {
    text: input.text.trim(),
    busy,
    allowed: () => {
      const block = scheduleBlock(input)
      if (block) showToast(block)
      return block === null
    },
    schedule: async (at) => {
      const ok = await create(draftRequest(input), at)
      if (ok) input.onScheduled()
      return ok
    }
  }
}
