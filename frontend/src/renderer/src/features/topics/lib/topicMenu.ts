import type { ActionMenuItem } from '../../../shared/ui/ActionMenu'
import type { Topic } from '../api/topics'
import type { TopicAbilities } from './topicRules'

export type TopicMenuAction =
  | 'follow'
  | 'leave'
  | 'notifications'
  | 'members'
  | 'source'
  | 'rename'
  | 'tags'
  | 'archive'
  | 'pin'
  | 'unpin'
  | 'close'
  | 'reopen'
  | 'delete'

export interface TopicMenuInput {
  topic: Topic
  /** É um post de fórum: tem etiquetas, dá para fixar e os textos falam de post. */
  forum: boolean
  abilities: TopicAbilities
}

type Item = ActionMenuItem<TopicMenuAction>

export const topicNoun = (forum: boolean): string => (forum ? 'post' : 'tópico')

const either = (first: boolean, a: Item, b: Item): Item => (first ? a : b)

function forumItems({ topic, forum, abilities }: TopicMenuInput): (Item | false)[] {
  if (!forum) return []
  return [
    abilities.edit && { action: 'tags', label: 'Editar etiquetas' },
    abilities.moderate &&
      either(
        topic.pinned,
        { action: 'unpin', label: 'Desafixar do topo' },
        { action: 'pin', label: 'Fixar no topo' }
      )
  ]
}

/** Os itens do menu do tópico, em grupos; cada um só para quem pode. */
export function topicMenuGroups(input: TopicMenuInput): Item[][] {
  const { topic, forum, abilities } = input
  const noun = topicNoun(forum)
  const groups: (Item | false)[][] = [
    [
      either(
        topic.joined === true,
        { action: 'leave', label: `Sair do ${noun}` },
        { action: 'follow', label: `Seguir ${noun}` }
      ),
      { action: 'notifications', label: `Notificações do ${noun}` },
      { action: 'members', label: 'Participantes' },
      topic.source_message_id !== null && { action: 'source', label: 'Ir para a mensagem de origem' }
    ],
    [
      abilities.edit && { action: 'rename', label: `Renomear ${noun}` },
      ...forumItems(input),
      abilities.edit && { action: 'archive', label: 'Mudar inatividade' }
    ],
    [
      abilities.edit &&
        either(
          topic.archived,
          { action: 'reopen', label: `Reabrir ${noun}` },
          { action: 'close', label: `Fechar ${noun}` }
        ),
      abilities.moderate && { action: 'delete', label: `Apagar ${noun}`, danger: true }
    ]
  ]
  return groups
    .map((group) => group.filter((item): item is Item => item !== false))
    .filter((group) => group.length > 0)
}
