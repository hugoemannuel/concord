import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useParentRoom } from '../../topics/hooks/useRoomAccess'
import { conversationIdOfRoom, roomDisappearing, type DisappearingSeconds } from '../lib/disappearing'

const NO_CHANNELS: readonly { id: string; disappearing_seconds?: number | null }[] = []

/**
 * Prazo das mensagens temporárias da sala (conversa ou canal). Na conversa, o `conversation:update` (alguém mudou o
 * prazo) recarrega a lista de conversas, como no desktop.
 */
export function useRoomDisappearing(room: string, serverId?: string): DisappearingSeconds | null {
  const conversations = useConversationsStore((s) => s.conversations)
  const channels = useServersStore((s) => (serverId ? s.channelsByServer[serverId] : undefined)) ?? NO_CHANNELS
  const conversationId = conversationIdOfRoom(room)
  useEffect(() => {
    if (!conversationId) return
    return onWsEvent((event) => {
      const id = (event.payload as { conversation_id?: string } | null)?.conversation_id
      if (event.type === 'conversation:update' && id === conversationId) void useConversationsStore.getState().load()
    })
  }, [conversationId])
  // O prazo de um tópico é o do canal pai.
  return roomDisappearing(useParentRoom(room), conversations, channels)
}
