import { request } from '../../../shared/api/client'

/** Prazo parado até o tópico sair da lista de ativos, em minutos. */
export type ArchiveMinutes = 60 | 1440 | 4320 | 10080

/**
 * Um tópico: canal filho de um canal de texto (ou post de um fórum). As
 * mensagens são as de qualquer canal, pelo id dele (docs/adr/0115).
 */
export interface Topic {
  id: string
  server_id: string
  /** O canal de onde ele saiu: vem dele a permissão, o modo lento e o prazo. */
  parent_id: string
  name: string
  owner_id: string
  source_message_id: string | null
  auto_archive_minutes: ArchiveMinutes
  /** Fechado à mão ou parado além do prazo, na hora da resposta (ver isArchived). */
  archived: boolean
  /** Fechado pela moderação: só quem modera escreve ou reabre. */
  locked: boolean
  /** Só em post de fórum. */
  pinned: boolean
  /** Num post de fórum, a primeira mensagem conta. */
  message_count: number
  member_count: number
  tag_ids: string[]
  last_activity_at: string
  created_at: string
  /** Eu participo. Os eventos para várias pessoas não trazem. */
  joined?: boolean
}

export interface TopicPage {
  topics: Topic[]
  next_cursor?: string
}

export interface NewTopic {
  name: string
  source_message_id?: string
  auto_archive_minutes?: ArchiveMinutes
}

export interface TopicChange {
  name?: string
  closed?: boolean
  auto_archive_minutes?: ArchiveMinutes
  pinned?: boolean
  tag_ids?: string[]
}

export type TopicListStatus = 'active' | 'archived'

export function listChannelTopics(
  channelId: string,
  status: TopicListStatus,
  cursor?: string
): Promise<TopicPage> {
  const query = new URLSearchParams({ status, ...(cursor ? { cursor } : {}) })
  return request<TopicPage>(`/channels/${channelId}/topics?${query}`)
}

/** Os ativos dos canais que a pessoa vê; de fórum, só os que ela segue. */
export function listServerTopics(serverId: string): Promise<{ topics: Topic[] }> {
  return request(`/servers/${serverId}/topics`)
}

export function createTopic(channelId: string, input: NewTopic): Promise<Topic> {
  return request<Topic>(`/channels/${channelId}/topics`, {
    method: 'POST',
    body: JSON.stringify(input)
  })
}

export function getTopic(id: string): Promise<Topic> {
  return request<Topic>(`/topics/${id}`)
}

export function updateTopic(id: string, change: TopicChange): Promise<Topic> {
  return request<Topic>(`/topics/${id}`, { method: 'PATCH', body: JSON.stringify(change) })
}

export function deleteTopic(id: string): Promise<void> {
  return request<void>(`/topics/${id}`, { method: 'DELETE' })
}

export function listTopicMembers(id: string): Promise<{ user_ids: string[] }> {
  return request(`/topics/${id}/members`)
}

/** Segue o tópico: passa a receber não lida e aviso de toda mensagem. */
export function followTopic(id: string): Promise<Topic> {
  return request<Topic>(`/topics/${id}/members/me`, { method: 'PUT' })
}

export function leaveTopic(id: string): Promise<Topic> {
  return request<Topic>(`/topics/${id}/members/me`, { method: 'DELETE' })
}
