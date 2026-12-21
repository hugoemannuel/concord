import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import type { Topic } from '../api/topics'
import { useTopicsStore } from '../store/topicsStore'

interface TopicPayload {
  server_id?: string
  topic_id?: string
  topic?: Topic
  post?: Topic
}

const put = ({ topic }: TopicPayload): void => {
  if (topic) useTopicsStore.getState().put(topic)
}

/** Quem cria já participa; o evento, que vai para todos, não diz. */
function putMine(topic: Topic | undefined): void {
  if (topic && topic.owner_id === useAuthStore.getState().user?.id) useTopicsStore.getState().put({ ...topic, joined: true })
}

function removed({ topic_id, server_id }: TopicPayload): void {
  if (!topic_id) return
  useTopicsStore.getState().remove(topic_id)
  useUnreadStore.getState().clearChannel(topic_id, server_id)
}

const HANDLERS: Record<string, (payload: TopicPayload) => void> = {
  'topic:create': (p) => {
    put(p)
    putMine(p.topic)
  },
  'topic:update': put,
  'topic:activity': put,
  'topic:joined': put,
  'topic:message': put,
  'topic:left': (p) => {
    put(p)
    if (p.topic) useUnreadStore.getState().clearChannel(p.topic.id, p.server_id)
  },
  'topic:delete': removed,
  'forum:post': (p) => putMine(p.post)
}

/** Mantém o store dos tópicos em dia com o servidor. */
export function applyTopicEvent(event: WsEvent): void {
  HANDLERS[event.type]?.((event.payload ?? {}) as TopicPayload)
}
