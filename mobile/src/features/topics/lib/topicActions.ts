import { editTopic, followTopic, leaveTopic, type Topic } from '../api/topics'
import type { TopicAbilities } from './topicAbilities'

export type TopicAction = 'follow' | 'leave' | 'rename' | 'close' | 'reopen' | 'pin' | 'unpin' | 'delete'

export interface TopicActionItem {
  action: TopicAction
  label: string
  danger?: boolean
}

type MaybeItem = TopicActionItem | false

/** As opções do tópico (ou do post) para esta pessoa: seguir ou sair, renomear, fechar, fixar e apagar. */
export function topicActionItems(topic: Topic, can: TopicAbilities, { isPost, closed }: { isPost: boolean; closed: boolean }): TopicActionItem[] {
  const what = isPost ? 'post' : 'tópico'
  const items: MaybeItem[] = [
    topic.joined ? { action: 'leave', label: `Deixar de seguir o ${what}` } : { action: 'follow', label: `Seguir o ${what}` },
    can.edit && { action: 'rename', label: `Renomear ${what}` },
    can.edit && (closed ? { action: 'reopen', label: `Reabrir ${what}` } : { action: 'close', label: `Fechar ${what}` }),
    isPost && can.moderate && (topic.pinned ? { action: 'unpin', label: 'Tirar do topo do fórum' } : { action: 'pin', label: 'Fixar no topo do fórum' }),
    can.moderate && { action: 'delete', label: `Apagar ${what}`, danger: true }
  ]
  return items.filter((item): item is TopicActionItem => item !== false)
}

/** As que vão direto ao servidor (renomear e apagar abrem uma folha antes); devolvem o tópico mudado. */
export const TOPIC_REQUESTS: Record<Exclude<TopicAction, 'rename' | 'delete'>, (id: string) => Promise<Topic>> = {
  follow: followTopic,
  leave: leaveTopic,
  close: (id) => editTopic(id, { closed: true }),
  reopen: (id) => editTopic(id, { closed: false }),
  pin: (id) => editTopic(id, { pinned: true }),
  unpin: (id) => editTopic(id, { pinned: false })
}
