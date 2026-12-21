import type { Message } from '../../chat/api/messages'
import type { Topic } from '../api/topics'
import { useTopicsStore } from '../store/topicsStore'

/** O tópico em que a mensagem foi escrita (undefined num canal comum). */
export const topicOfMessage = (message: Message): Topic | undefined => (message.channel_id ? useTopicsStore.getState().byId[message.channel_id] : undefined)

/**
 * Participo do tópico desta mensagem? Sem saber, vale quem o servidor manda: participantes, e quem foi marcado por
 * @all, @here ou cargo. A mesma regra do desktop (features/topics/lib/topicArrival).
 */
export function followsTopic(topic: Topic | undefined, message: Message): boolean {
  if (!topic) return false
  return topic.joined ?? !(message.mention_everyone || message.mention_roles?.length)
}
