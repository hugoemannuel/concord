import { request } from '../../../shared/api/client'

/** Prazos de inatividade que o servidor aceita, em minutos. */
export type AutoArchiveMinutes = 60 | 1440 | 4320 | 10080

/** Um tópico: canal filho de um canal de texto ou, num fórum, um post (ADR 0115). As mensagens são as de qualquer canal. */
export interface Topic {
  id: string
  server_id: string
  parent_id: string
  name: string
  owner_id: string
  source_message_id: string | null
  auto_archive_minutes: AutoArchiveMinutes
  /** Fechado à mão ou parado há mais que o prazo (na hora da resposta: use isArchivedNow). */
  archived: boolean
  /** Fechado pela moderação: só quem modera escreve ou reabre. */
  locked: boolean
  /** Só post de fórum. */
  pinned: boolean
  /** Num post, a primeira mensagem conta. */
  message_count: number
  member_count: number
  tag_ids: string[]
  last_activity_at: string
  created_at: string
  /** Eu participo. Não vem nos eventos que vão para várias pessoas. */
  joined?: boolean
}

export type TopicStatus = 'active' | 'archived'

export interface TopicPage {
  topics: Topic[]
  next_cursor?: string
}

export interface CreateTopicInput {
  name: string
  source_message_id?: string
  auto_archive_minutes?: AutoArchiveMinutes
}

export interface EditTopicInput {
  name?: string
  closed?: boolean
  pinned?: boolean
  auto_archive_minutes?: AutoArchiveMinutes
  /** Só post de fórum: troca todas. */
  tag_ids?: string[]
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

export function listTopics(channelId: string, status: TopicStatus, cursor?: string): Promise<TopicPage> {
  const query = new URLSearchParams({ status })
  if (cursor) query.set('cursor', cursor)
  return request<TopicPage>(`/channels/${channelId}/topics?${query.toString()}`)
}

export function createTopic(channelId: string, input: CreateTopicInput): Promise<Topic> {
  return request<Topic>(`/channels/${channelId}/topics`, json('POST', input))
}

/** Os ativos dos canais que a pessoa vê; de fórum, só os que ela segue. */
export async function listServerTopics(serverId: string): Promise<Topic[]> {
  return (await request<{ topics: Topic[] }>(`/servers/${serverId}/topics`)).topics
}

export const getTopic = (id: string): Promise<Topic> => request<Topic>(`/topics/${id}`)

export const editTopic = (id: string, input: EditTopicInput): Promise<Topic> => request<Topic>(`/topics/${id}`, json('PATCH', input))

export const deleteTopic = (id: string): Promise<void> => request<void>(`/topics/${id}`, { method: 'DELETE' })

/** Quem participa (os primeiros 100). */
export const listTopicMembers = async (id: string): Promise<string[]> => (await request<{ user_ids: string[] | null }>(`/topics/${id}/members`)).user_ids ?? []

export const followTopic = (id: string): Promise<Topic> => request<Topic>(`/topics/${id}/members/me`, { method: 'PUT' })

export const leaveTopic = (id: string): Promise<Topic> => request<Topic>(`/topics/${id}/members/me`, { method: 'DELETE' })
