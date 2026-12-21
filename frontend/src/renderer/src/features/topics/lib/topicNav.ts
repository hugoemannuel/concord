// Os lugares do servidor em lista: para os atalhos de "próximo canal" e para a
// lista de silenciados das configurações.
import type { Channel } from '../../servers/api/channels'
import { channelPath, topicPath } from './topicRoute'
import { sidebarTopics, type TopicMap } from './topicState'

export interface NavTarget {
  path: string
  room: string
}

/** Canais de texto e fóruns na ordem da lista, cada um seguido dos tópicos da barra lateral. */
export function serverNavTargets(input: {
  serverId: string
  channels: Channel[]
  topics: TopicMap
  hasNews: (topicId: string) => boolean
  now: number
  /** O tópico aberto entra na lista mesmo arquivado ou não seguido: é dele que se parte. */
  activeId?: string
}): NavTarget[] {
  const { serverId, topics, hasNews, now, activeId } = input
  return input.channels
    .filter((channel) => channel.server_id === serverId && channel.type !== 'voice')
    .flatMap((channel) => {
      const { shown } = sidebarTopics(topics, {
        parentId: channel.id,
        forum: channel.type === 'forum',
        now,
        hasNews,
        activeId
      })
      return [
        { path: channelPath(serverId, channel.id), room: `channel:${channel.id}` },
        ...shown.map((topic) => ({ path: topicPath(topic), room: `channel:${topic.id}` }))
      ]
    })
}

export interface MutedRow {
  id: string
  serverId: string
  /** Como aparece na lista: canal com #, tópico sem. */
  label: string
  name: string
}

/** Canais e tópicos com preferência própria, com nome e servidor; os que o app não conhece ficam de fora. */
export function mutedChannelRows(
  ids: string[],
  namesByServer: Record<string, Record<string, string>>,
  topics: TopicMap
): MutedRow[] {
  return ids.flatMap((id): MutedRow[] => {
    const topic = topics[id]
    if (topic) return [{ id, serverId: topic.server_id, label: topic.name, name: topic.name }]
    const serverId = Object.keys(namesByServer).find((sid) => namesByServer[sid]?.[id])
    if (!serverId) return []
    const name = namesByServer[serverId][id]
    return [{ id, serverId, label: `#${name}`, name }]
  })
}
