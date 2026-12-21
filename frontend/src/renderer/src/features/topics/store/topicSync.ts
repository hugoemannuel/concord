import { isChatRoomOpen, useChatStore } from '../../chat/store/chatStore'
import { withoutTopicRooms } from '../lib/topicRooms'
import { roomHasNews } from '../lib/topicState'
import { useTopicStore } from './topicStore'

/** Aberto na tela ou com não lida: não some só porque ficou fora da lista de ativos. */
const inUse = (topicId: string): boolean =>
  isChatRoomOpen(`channel:${topicId}`) || roomHasNews(useChatStore.getState(), topicId)

/** Relê os tópicos ativos do servidor; os que não existem mais levam junto as não lidas. */
export async function syncServerTopics(serverId: string): Promise<void> {
  const gone = await useTopicStore.getState().loadServer(serverId, inUse)
  if (gone.length > 0) useChatStore.setState((state) => withoutTopicRooms(state, gone, serverId))
}
