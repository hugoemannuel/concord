import { ApiError } from '../../../shared/api/client'

// Resposta pela notificação (ADR 0091): a parte pura. Decide para onde a resposta
// vai, lê a resposta do expo-notifications e escolhe o texto da falha.

/** Mesmo nome do backend (push.ReplyCategory). */
export const REPLY_CATEGORY = 'message_reply'
export const REPLY_ACTION = 'reply'

export const REPLY_TEXTS = {
  button: 'Responder',
  placeholder: 'Mensagem',
  failureTitle: 'Não deu para enviar',
  failureBody: 'Toque para abrir a conversa e tentar de novo.',
  slowmode: 'Modo lento: espere um pouco para mandar outra mensagem.',
  forbidden: 'Você não pode mandar mensagens aqui.'
} as const

export type ReplyTarget = { kind: 'conversation'; id: string } | { kind: 'channel'; id: string; replyToId?: string }

type Data = Record<string, unknown>

const text = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined)
const record = (v: unknown): Data | undefined => (v && typeof v === 'object' ? (v as Data) : undefined)

function channelTarget(d: Data): ReplyTarget | null {
  const id = text(d.channel_id)
  if (!id) return null
  const replyToId = text(d.message_id)
  return replyToId ? { kind: 'channel', id, replyToId } : { kind: 'channel', id }
}

/** DM/grupo respondem na conversa; menção, no canal citando a mensagem. O resto não tem resposta. */
export function replyTarget(data: Data | undefined): ReplyTarget | null {
  if (data?.type === 'dm') {
    const id = text(data.conversation_id)
    return id ? { kind: 'conversation', id } : null
  }
  if (data?.type === 'mention') return channelTarget(data)
  return null
}

export const isRepliable = (data: Data | undefined): boolean => replyTarget(data) !== null

export function failureText(err: unknown): string {
  if (err instanceof ApiError && err.status === 429 && err.code === 'slowmode') return REPLY_TEXTS.slowmode
  if (err instanceof ApiError && err.status === 403) return REPLY_TEXTS.forbidden
  return REPLY_TEXTS.failureBody
}

export interface QuickReplyInput {
  /** Id da notificação no aparelho (para fechá-la). */
  identifier: string
  text: string
  /** O `data` da notificação original (a rota). */
  data: Data
}

function contentData(raw: unknown): Data {
  if (typeof raw !== 'string') return record(raw) ?? {}
  try {
    return record(JSON.parse(raw)) ?? {}
  } catch {
    return {}
  }
}

/** A resposta pode chegar direta (listener) ou embrulhada (bundle da tarefa em segundo plano). */
function unwrap(raw: unknown): Data | undefined {
  const r = record(raw)
  if (!r || r.actionIdentifier !== undefined) return r
  return record(r.response) ?? record(r.data)
}

export function parseReplyResponse(raw: unknown): QuickReplyInput | null {
  const response = unwrap(raw)
  if (response?.actionIdentifier !== REPLY_ACTION) return null
  const request = record(record(response.notification)?.request)
  const identifier = text(request?.identifier)
  if (!identifier) return null
  const userText = typeof response.userText === 'string' ? response.userText : ''
  // No listener o JS já converteu a rota em content.data; no bundle nativo da tarefa ela
  // vem só em content.dataString (NotificationSerializer.toBundle).
  const content = record(request?.content)
  return { identifier, text: userText, data: contentData(content?.data ?? content?.dataString) }
}
