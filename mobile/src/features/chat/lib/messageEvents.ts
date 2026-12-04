import type { Message } from '../api/messages'
import { mergeMessages, removeMessage } from './messageList'
import { applyReactionAdd, applyReactionRemove } from './reactions'

/** Canal de texto ou conversa (DM ou grupo) cuja lista o evento pode mudar. */
export interface EventTarget {
  kind: 'channel' | 'conversation'
  id: string
}

interface MessageEvent {
  type: string
  payload: unknown
}

type Payload = {
  message?: Message & { pinned_at?: string | null }
  message_id?: string
  channel_id?: string | null
  conversation_id?: string | null
  user_id?: string
  emoji?: string
}

const belongsTo = (target: EventTarget, ids: { channel_id?: string | null; conversation_id?: string | null }): boolean =>
  (target.kind === 'channel' ? ids.channel_id : ids.conversation_id) === target.id

const mapMessage = (list: Message[], id: string, change: (m: Message) => Message): Message[] =>
  list.map((m) => (m.id === id ? change(m) : m))

/** A mensagem sai; quem respondia a ela continua com o reply_to_id e mostra "a original foi excluída". */
export function withDeleted(list: Message[], id: string): Message[] {
  return removeMessage(list, id).map((m) => (m.reply_to_id === id && m.reply_to ? { ...m, reply_to: null } : m))
}

function reactionEvent(list: Message[], type: string, p: Payload): Message[] | null {
  if (!p.message_id || !p.user_id || !p.emoji) return null
  const { emoji, user_id } = p
  const apply = type === 'message:reaction:add' ? applyReactionAdd : applyReactionRemove
  return mapMessage(list, p.message_id, (m) => ({ ...m, reactions: apply(m.reactions, emoji, user_id) }))
}

type Handler = (list: Message[], p: Payload, type: string) => Message[] | null

const HANDLERS: Record<string, { matches: (t: EventTarget, p: Payload) => boolean; apply: Handler }> = {
  'message:create': { matches: (t, p) => Boolean(p.message && belongsTo(t, p.message)), apply: (l, p) => mergeMessages(l, [p.message!]) },
  'message:update': { matches: (t, p) => Boolean(p.message && belongsTo(t, p.message)), apply: (l, p) => mergeMessages(l, [p.message!]) },
  'message:delete': { matches: (t, p) => Boolean(p.message_id && belongsTo(t, p)), apply: (l, p) => withDeleted(l, p.message_id!) },
  'message:reaction:add': { matches: belongsTo, apply: (l, p, type) => reactionEvent(l, type, p) },
  'message:reaction:remove': { matches: belongsTo, apply: (l, p, type) => reactionEvent(l, type, p) },
  'channel:pin:add': {
    matches: (t, p) => Boolean(p.message?.id && belongsTo(t, p)),
    apply: (l, p) => mapMessage(l, p.message!.id, (m) => ({ ...m, pinned_at: p.message!.pinned_at ?? null }))
  },
  'channel:pin:remove': {
    matches: (t, p) => Boolean(p.message_id && belongsTo(t, p)),
    apply: (l, p) => mapMessage(l, p.message_id!, (m) => ({ ...m, pinned_at: null }))
  }
}

/** Aplica um evento do WebSocket à lista deste chat (null = não é deste chat ou não é de mensagem). */
export function applyMessageEvent(current: Message[], event: MessageEvent, target: EventTarget): Message[] | null {
  const handler = HANDLERS[event.type]
  const payload = (event.payload ?? {}) as Payload
  if (!handler || !handler.matches(target, payload)) return null
  return handler.apply(current, payload, event.type)
}
