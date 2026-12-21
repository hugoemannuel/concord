// Mensagem que chegou num tópico: quem é avisado e para onde o aviso leva.
import type { Message } from '../../chat/api/messages'
import { messagePreview } from '../../chat/lib/polls'
import type { AppNotification } from '../../notifications/lib/notifications'
import { serverDisplayName } from '../../servers/lib/serverNames'
import type { Topic } from '../api/topics'
import { topicPath } from './topicRoute'

/**
 * Participo do tópico desta mensagem? Sem saber (tópico de um servidor que não
 * abri), vale quem o servidor manda: participantes, e os marcados em massa.
 */
export function followsTopic(topic: Topic | undefined, msg: Message): boolean {
  if (!topic) return false
  return topic.joined ?? !(msg.mention_everyone || msg.mention_roles?.length)
}

const MAX_BODY = 140

/** O aviso de uma mensagem de tópico: o da menção, se houve, ou "Ana em Churrasco". */
export function topicAlert(
  topic: Topic,
  msg: Message,
  mention: AppNotification | null,
  nicknames?: Record<string, string>
): AppNotification {
  const route = topicPath(topic)
  if (mention) return { ...mention, route }
  const author = serverDisplayName({ nickname: nicknames?.[msg.author_id] }, msg.author, 'Alguém')
  const body = messagePreview(msg)
  return {
    kind: 'message',
    title: `${author} em ${topic.name}`,
    body: body.length > MAX_BODY ? `${body.slice(0, MAX_BODY - 1)}…` : body,
    route
  }
}
