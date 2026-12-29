import type { Message, Poll } from '../api/messages'
import type { Topic } from '../../topics/api/topics'
import { withoutTopicCard, withTopicCard } from '../../topics/lib/sourceCard'
import { LOCAL_PURGE, purgeReaches, wasPurged, type LocalPurge } from '../../messagepurge/lib/purgeLocal'
import { applyPollUpdate } from './polls'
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
  /** message:reaction:add: posta (ou trocada) como super reação. */
  super?: boolean
  /** message:poll:update: as contagens novas e, se fui eu que votei, as minhas respostas. */
  poll?: Poll
  voter_id?: string
  voter_answer_ids?: number[] | null
  /** topic:*: o tópico, o canal pai e (apagado) o id. */
  topic?: Topic
  parent_id?: string
  topic_id?: string
  /** Limpeza das minhas mensagens, pedida neste aparelho. */
  purge?: LocalPurge
}

export const belongsTo = (target: EventTarget, ids: { channel_id?: string | null; conversation_id?: string | null }): boolean =>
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
  const adding = type === 'message:reaction:add'
  return mapMessage(list, p.message_id, (m) => ({
    ...m,
    reactions: adding ? applyReactionAdd(m.reactions, emoji, user_id, p.super === true) : applyReactionRemove(m.reactions, emoji, user_id)
  }))
}

type Handler = (list: Message[], p: Payload, type: string, meId: string | null) => Message[] | null

interface EventHandler {
  matches: (t: EventTarget, p: Payload) => boolean
  apply: Handler
}

/** O message:update não traz o cartão do tópico: o que a mensagem já tinha continua. */
const keepingTopic = (list: Message[], updated: Message): Message => ({ ...updated, topic: updated.topic ?? list.find((m) => m.id === updated.id)?.topic })

/** Editaram uma antiga que não está carregada: entrar sozinha na lista viraria o fim dela, e a rolagem pularia o meio. */
const withUpdated = (list: Message[], updated: Message): Message[] =>
  list.some((m) => m.id === updated.id) ? mergeMessages(list, [keepingTopic(list, updated)]) : list

const isParent = (t: EventTarget, p: Payload): boolean => t.kind === 'channel' && p.parent_id === t.id

/** Tópico deste canal criado, mudado ou com mensagem nova: o cartão na mensagem de origem acompanha. */
const TOPIC_CARD: EventHandler = { matches: isParent, apply: (l, p) => (p.topic ? withTopicCard(l, p.topic) : null) }

const HANDLERS: Record<string, EventHandler> = {
  'message:create': { matches: (t, p) => Boolean(p.message && belongsTo(t, p.message)), apply: (l, p) => mergeMessages(l, [p.message!]) },
  'message:update': { matches: (t, p) => Boolean(p.message && belongsTo(t, p.message)), apply: (l, p) => withUpdated(l, p.message!) },
  'message:delete': { matches: (t, p) => Boolean(p.message_id && belongsTo(t, p)), apply: (l, p) => withDeleted(l, p.message_id!) },
  'message:reaction:add': { matches: belongsTo, apply: (l, p, type) => reactionEvent(l, type, p) },
  'message:reaction:remove': { matches: belongsTo, apply: (l, p, type) => reactionEvent(l, type, p) },
  'channel:pin:add': {
    matches: (t, p) => Boolean(p.message?.id && belongsTo(t, p)),
    apply: (l, p) => mapMessage(l, p.message!.id, (m) => ({ ...m, pinned_at: p.message!.pinned_at ?? null }))
  },
  'message:poll:update': {
    matches: (t, p) => Boolean(p.message_id && p.poll && belongsTo(t, p)),
    apply: (l, p, _type, meId) => mapMessage(l, p.message_id!, (m) => ({ ...m, poll: applyPollUpdate(m.poll, { poll: p.poll!, voter_id: p.voter_id, voter_answer_ids: p.voter_answer_ids }, meId) }))
  },
  'channel:pin:remove': {
    matches: (t, p) => Boolean(p.message_id && belongsTo(t, p)),
    apply: (l, p) => mapMessage(l, p.message_id!, (m) => ({ ...m, pinned_at: null }))
  },
  [LOCAL_PURGE]: {
    matches: (t, p) => Boolean(p.purge && purgeReaches(t, p.purge)),
    apply: (l, p) => l.filter((m) => wasPurged(m, p.purge!)).reduce((rest, m) => withDeleted(rest, m.id), l)
  },
  'topic:create': TOPIC_CARD,
  'topic:update': TOPIC_CARD,
  'topic:activity': TOPIC_CARD,
  'topic:delete': { matches: isParent, apply: (l, p) => (p.topic_id ? withoutTopicCard(l, p.topic_id) : null) }
}

/**
 * Aplica um evento do WebSocket à lista deste chat (null = não é deste chat ou não é de mensagem). `meId`: na
 * enquete, o "meu voto" só muda quando quem votou fui eu.
 */
export function applyMessageEvent(current: Message[], event: MessageEvent, target: EventTarget, meId: string | null = null): Message[] | null {
  const handler = HANDLERS[event.type]
  const payload = (event.payload ?? {}) as Payload
  if (!handler || !handler.matches(target, payload)) return null
  return handler.apply(current, payload, event.type, meId)
}
