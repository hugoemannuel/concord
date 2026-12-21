// O que os tópicos mudam no estado das salas do chat (chatStore): o cartão na
// mensagem de origem e a sala que some com o tópico apagado.
import type { Message, MessageTopic } from '../../chat/api/messages'
import type { Topic } from '../api/topics'

type MessagesByRoom = Record<string, Message[]>

const roomOf = (channelId: string): string => `channel:${channelId}`

const cardOf = (topic: Topic): MessageTopic => ({
  id: topic.id,
  name: topic.name,
  message_count: topic.message_count,
  last_activity_at: topic.last_activity_at,
  archived: topic.archived,
  locked: topic.locked
})

function setCard(
  rooms: MessagesByRoom,
  channelId: string,
  owns: (m: Message) => boolean,
  card: MessageTopic | null
): MessagesByRoom {
  const room = roomOf(channelId)
  if (!rooms[room]?.some(owns)) return rooms
  return { ...rooms, [room]: rooms[room].map((m) => (owns(m) ? { ...m, topic: card } : m)) }
}

/** O cartão do tópico na mensagem que o abriu, se ela está carregada. */
export function withTopicCard(rooms: MessagesByRoom, topic: Topic): MessagesByRoom {
  if (!topic.source_message_id) return rooms
  return setCard(rooms, topic.parent_id, (m) => m.id === topic.source_message_id, cardOf(topic))
}

export const withoutTopicCard = (
  rooms: MessagesByRoom,
  parentId: string,
  topicId: string
): MessagesByRoom => setCard(rooms, parentId, (m) => m.topic?.id === topicId, null)

export interface TopicRoomsState {
  messagesByRoom: MessagesByRoom
  unreadByRoom: Record<string, number>
  mentionsByRoom: Record<string, number>
  unreadByServer: Record<string, number>
  mentionsByServer: Record<string, number>
  activeRoom: string | null
}

const omit = <T>(map: Record<string, T>, keys: string[]): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([key]) => !keys.includes(key)))

/** Os tópicos sumiram: saem as salas e, do total do servidor, só o que era delas. */
export function withoutTopicRooms(
  state: TopicRoomsState,
  topicIds: string[],
  serverId: string
): TopicRoomsState {
  const rooms = topicIds.map(roomOf)
  const discount = (total: Record<string, number>, byRoom: Record<string, number>): Record<string, number> => {
    const gone = rooms.reduce((sum, room) => sum + (byRoom[room] ?? 0), 0)
    return gone === 0 ? total : { ...total, [serverId]: Math.max(0, (total[serverId] ?? 0) - gone) }
  }
  return {
    messagesByRoom: omit(state.messagesByRoom, rooms),
    unreadByRoom: omit(state.unreadByRoom, rooms),
    mentionsByRoom: omit(state.mentionsByRoom, rooms),
    unreadByServer: discount(state.unreadByServer, state.unreadByRoom),
    mentionsByServer: discount(state.mentionsByServer, state.mentionsByRoom),
    activeRoom: state.activeRoom && rooms.includes(state.activeRoom) ? null : state.activeRoom
  }
}
