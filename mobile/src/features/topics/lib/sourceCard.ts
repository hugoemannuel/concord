import type { Message, MessageTopic } from '../../chat/api/messages'
import type { Topic } from '../api/topics'

const cardOf = ({ id, name, message_count, last_activity_at, archived, locked }: Topic): MessageTopic => ({ id, name, message_count, last_activity_at, archived, locked })

/** Põe (ou atualiza) o cartão do tópico na mensagem que o abriu. */
export function withTopicCard(list: Message[], topic: Topic): Message[] {
  if (!topic.source_message_id) return list
  return list.map((m) => (m.id === topic.source_message_id ? { ...m, topic: cardOf(topic) } : m))
}

/** O tópico foi apagado: a mensagem fica, sem o cartão. */
export function withoutTopicCard(list: Message[], topicId: string): Message[] {
  return list.map((m) => (m.topic?.id === topicId ? { ...m, topic: undefined } : m))
}
