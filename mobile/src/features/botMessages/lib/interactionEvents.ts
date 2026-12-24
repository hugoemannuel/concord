// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/interactionEvents.ts): mantenha os dois iguais.
// Leitura dos eventos interaction:* do WebSocket: o que
// vem fora do formato vira null e é ignorado.
import type { WsEvent } from '../../../shared/api/ws'
import type { Message } from '../../chat/api/messages'
import { isRecord, keepWithId } from '../../../shared/lib/listGuards'
import type { BotIdentity, ModalField } from './types'

export interface ModalRequest {
  interactionId: string
  room: string
  bot: BotIdentity
  customId: string
  title: string
  fields: ModalField[]
}

export type InteractionEvent =
  | { kind: 'done'; id: string }
  | { kind: 'deferred'; id: string }
  | { kind: 'failed'; id: string; reason: unknown }
  | { kind: 'reply'; id: string; room: string; message: Message }
  | { kind: 'edit'; id: string; message: Message }
  | { kind: 'delete'; id: string; messageId: string }
  | { kind: 'modal'; id: string; request: ModalRequest }

type Payload = Record<string, unknown>

const roomOf = (p: Payload): string | null => {
  if (typeof p.channel_id === 'string' && p.channel_id) return `channel:${p.channel_id}`
  return typeof p.conversation_id === 'string' ? `conversation:${p.conversation_id}` : null
}

const messageOf = (p: Payload): Message | null =>
  isRecord(p.message) && typeof p.message.id === 'string' ? (p.message as unknown as Message) : null

function replyEvent(id: string, p: Payload): InteractionEvent | null {
  const room = roomOf(p)
  const message = messageOf(p)
  return room && message ? { kind: 'reply', id, room, message } : null
}

function updateEvent(id: string, p: Payload): InteractionEvent {
  const message = messageOf(p)
  if (message) return { kind: 'edit', id, message }
  return typeof p.deleted_message_id === 'string'
    ? { kind: 'delete', id, messageId: p.deleted_message_id }
    : { kind: 'done', id }
}

function modalEvent(id: string, p: Payload): InteractionEvent | null {
  const room = roomOf(p)
  const fields = keepWithId<ModalField>(p.fields, 'id', 'bot-modal')
  if (!room || typeof p.custom_id !== 'string' || !isRecord(p.bot) || fields.length === 0) return null
  return {
    kind: 'modal',
    id,
    request: {
      interactionId: id,
      room,
      bot: p.bot as unknown as BotIdentity,
      customId: p.custom_id,
      title: String(p.title ?? ''),
      fields
    }
  }
}

const READERS: Record<string, (id: string, p: Payload) => InteractionEvent | null> = {
  'interaction:reply': replyEvent,
  'interaction:update': updateEvent,
  'interaction:modal': modalEvent,
  'interaction:deferred': (id) => ({ kind: 'deferred', id }),
  'interaction:failed': (id, p) => ({ kind: 'failed', id, reason: p.reason })
}

export function readInteractionEvent(event: WsEvent): InteractionEvent | null {
  const p = event.payload
  if (!isRecord(p) || typeof p.interaction_id !== 'string') return null
  return READERS[event.type]?.(p.interaction_id, p) ?? null
}
