import { request } from '../../../shared/api/client'
import type { Message } from '../../chat/api/messages'

// Porte do api/agenda do desktop (frontend/src/renderer/src/features/agenda, ADR 0116).

/** De onde a mensagem é: canal de servidor ou conversa (1:1 ou grupo). */
export interface MessageOrigin {
  server_id?: string
  server_name?: string
  channel_name?: string
  /** A mensagem é de um tópico (ou post) deste canal; `channel_name` é o nome dele. */
  topic_parent_id?: string
  conversation_type?: 'dm' | 'group'
  conversation_name?: string
  /** A outra pessoa da DM 1:1. */
  dm_user?: { id: string; username: string; display_name?: string }
}

const SCHEDULED = '/users/me/scheduled-messages'
const REMINDERS = '/users/me/message-reminders'

/** Uma mensagem agendada minha. A que saiu some da lista. */
export interface ScheduledMessage {
  id: string
  channel_id?: string
  conversation_id?: string
  content: string
  reply_to_id?: string
  send_at: string
  /** sending: está saindo agora. failed: não saiu (ver fail_reason). */
  status: 'pending' | 'sending' | 'failed'
  fail_reason?: string
  /** Quando vi que ela não saiu. */
  seen_at?: string
  /** Para onde vai; ausente quando a sala sumiu ou não a vejo mais. */
  origin?: MessageOrigin
}

/** Um lembrete meu. A mensagem só vem com `state` "ok". */
export interface MessageReminder {
  id: string
  message_id?: string
  remind_at: string
  /** Quando avisou; ausente = ainda não chegou a hora. */
  fired_at?: string
  seen_at?: string
  state: 'ok' | 'deleted' | 'no_access'
  message?: Message
  origin?: MessageOrigin
}

export interface NewScheduledMessage {
  channel_id?: string
  conversation_id?: string
  content: string
  reply_to_id?: string
  mention_role_ids?: string[]
  send_at: string
}

const at = (base: string, id: string): string => `${base}/${encodeURIComponent(id)}`

export function listScheduled(): Promise<ScheduledMessage[]> {
  return request<ScheduledMessage[]>(SCHEDULED)
}

export function createScheduled(input: NewScheduledMessage): Promise<ScheduledMessage> {
  return request<ScheduledMessage>(SCHEDULED, { method: 'POST', body: JSON.stringify(input) })
}

/** Troca o texto e, com `send_at`, o horário (a que não saiu volta para a fila). */
export function updateScheduled(id: string, input: { content?: string; send_at?: string }): Promise<void> {
  return request<void>(at(SCHEDULED, id), { method: 'PATCH', body: JSON.stringify(input) })
}

export function sendScheduledNow(id: string): Promise<void> {
  return request<void>(`${at(SCHEDULED, id)}/send`, { method: 'POST' })
}

export function deleteScheduled(id: string): Promise<void> {
  return request<void>(at(SCHEDULED, id), { method: 'DELETE' })
}

/** Vi as que não saíram. */
export function seeScheduled(): Promise<void> {
  return request<void>(`${SCHEDULED}/seen`, { method: 'POST' })
}

export function listReminders(): Promise<MessageReminder[]> {
  return request<MessageReminder[]>(REMINDERS)
}

/** Cria o lembrete da mensagem ou muda o horário do que já existe. */
export function setReminder(messageId: string, remindAt: string): Promise<void> {
  return request<void>(at(REMINDERS, messageId), {
    method: 'PUT',
    body: JSON.stringify({ remind_at: remindAt })
  })
}

/** Muda o horário pelo id do lembrete (serve com a mensagem já apagada). */
export function moveReminder(id: string, remindAt: string): Promise<void> {
  return request<void>(at(REMINDERS, id), {
    method: 'PATCH',
    body: JSON.stringify({ remind_at: remindAt })
  })
}

export function deleteReminder(id: string): Promise<void> {
  return request<void>(at(REMINDERS, id), { method: 'DELETE' })
}

/** Vi estes avisos (sem ids, todos). */
export function seeReminders(ids: string[] = []): Promise<void> {
  return request<void>(`${REMINDERS}/seen`, { method: 'POST', body: JSON.stringify({ ids }) })
}
