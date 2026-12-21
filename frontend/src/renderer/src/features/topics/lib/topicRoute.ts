// Endereço do tópico: o do canal pai mais /topicos/<id>, para recarregar e linkar.
import type { Topic } from '../api/topics'

const FULL_PARAM = 'tela'
const FULL_VALUE = 'cheia'

export const channelPath = (serverId: string, channelId: string): string =>
  `/servers/${serverId}/channels/${channelId}`

export function topicPath(
  topic: Pick<Topic, 'server_id' | 'parent_id' | 'id'>,
  full = false
): string {
  const path = `${channelPath(topic.server_id, topic.parent_id)}/topicos/${topic.id}`
  return full ? `${path}?${FULL_PARAM}=${FULL_VALUE}` : path
}

export const isFullTopic = (query: URLSearchParams): boolean => query.get(FULL_PARAM) === FULL_VALUE

const TOPIC_PATH = /^\/servers\/([^/]+)\/channels\/([^/]+)\/topicos\/([^/]+)/

export function parseTopicPath(
  path: string
): { serverId: string; channelId: string; topicId: string } | null {
  const match = TOPIC_PATH.exec(path)
  return match ? { serverId: match[1], channelId: match[2], topicId: match[3] } : null
}

/** Largura a partir da qual o tópico cabe ao lado do canal (com a barra de canais aberta). */
export const TOPIC_WIDE_QUERY = '(min-width: 1024px)'

/** Onde o tópico aparece: numa coluna ao lado do canal ou no lugar dele. */
export type TopicPlace = 'none' | 'panel' | 'full'

export function topicPlace(s: {
  topicId: string | undefined
  full: boolean
  wide: boolean
  /** Os resultados da busca ocupam a coluna da direita. */
  searchOpen: boolean
}): TopicPlace {
  if (!s.topicId) return 'none'
  return s.full || !s.wide || s.searchOpen ? 'full' : 'panel'
}
