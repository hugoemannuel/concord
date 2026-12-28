import { editTopic, followTopic, leaveTopic, type Topic } from '../api/topics'
import type { TopicAbilities } from './topicAbilities'

/** As que abrem uma folha antes de qualquer pedido ao servidor. */
export const TOPIC_DIALOGS = ['members', 'rename', 'tags', 'archive', 'delete'] as const
export type TopicDialog = (typeof TOPIC_DIALOGS)[number]

/** As que vão direto ao servidor. */
type TopicRequest = 'follow' | 'leave' | 'close' | 'reopen' | 'pin' | 'unpin'

export type TopicAction = TopicDialog | TopicRequest | 'source'

export const isTopicDialog = (action: TopicAction): action is TopicDialog => (TOPIC_DIALOGS as readonly string[]).includes(action)

export interface TopicActionItem {
  action: TopicAction
  label: string
  danger?: boolean
}

type MaybeItem = TopicActionItem | false

/** Só no post de fórum: etiquetas e o topo da lista. */
function postItems(topic: Topic, can: TopicAbilities, isPost: boolean): MaybeItem[] {
  if (!isPost) return []
  return [
    can.edit && { action: 'tags', label: 'Editar etiquetas' },
    can.moderate && (topic.pinned ? { action: 'unpin', label: 'Desafixar do topo' } : { action: 'pin', label: 'Fixar no topo' })
  ]
}

/** As opções do tópico (ou do post) para esta pessoa, na ordem do menu do desktop. */
export function topicActionItems(topic: Topic, can: TopicAbilities, { isPost, closed }: { isPost: boolean; closed: boolean }): TopicActionItem[] {
  const what = isPost ? 'post' : 'tópico'
  const items: MaybeItem[] = [
    topic.joined ? { action: 'leave', label: `Sair do ${what}` } : { action: 'follow', label: `Seguir ${what}` },
    { action: 'members', label: 'Participantes' },
    topic.source_message_id !== null && { action: 'source', label: 'Ir para a mensagem de origem' },
    can.edit && { action: 'rename', label: `Renomear ${what}` },
    ...postItems(topic, can, isPost),
    can.edit && { action: 'archive', label: 'Mudar inatividade' },
    can.edit && (closed ? { action: 'reopen', label: `Reabrir ${what}` } : { action: 'close', label: `Fechar ${what}` }),
    can.moderate && { action: 'delete', label: `Apagar ${what}`, danger: true }
  ]
  return items.filter((item): item is TopicActionItem => item !== false)
}

/** O pedido de cada ação direta; devolve o tópico mudado. */
export const TOPIC_REQUESTS: Record<TopicRequest, (id: string) => Promise<Topic>> = {
  follow: followTopic,
  leave: leaveTopic,
  close: (id) => editTopic(id, { closed: true }),
  reopen: (id) => editTopic(id, { closed: false }),
  pin: (id) => editTopic(id, { pinned: true }),
  unpin: (id) => editTopic(id, { pinned: false })
}
