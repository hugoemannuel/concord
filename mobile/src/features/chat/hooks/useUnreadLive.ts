import { useEffect, useRef } from 'react'
import { onRealtimeReconnect, realtime } from '../../../shared/api/realtime'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { Message } from '../api/messages'
import type { UnreadCatchUp } from '../lib/unreadCatchUp'
import { shouldCountUnread } from '../lib/unreadCounts'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useUnreadStore } from '../store/unreadStore'
import { unreadHit, useUnreadCatchUp } from './useUnreadCatchUp'
import { useUnreadPrune } from './useUnreadPrune'

type Payload = { message?: Message; server_id?: string } | null

/** topic:message é a mensagem de um tópico que não está aberto: conta como a de um canal. */
const MESSAGE_EVENTS = new Set(['message:create', 'topic:message'])

function countChannelMessage(message: Message, channelId: string, serverId: string | undefined, catchUp: UnreadCatchUp): void {
  const me = useAuthStore.getState().user
  if (serverId) catchUp.noteLive(message, serverId)
  // Escrevi por outro aparelho: o que havia no canal eu li lá.
  if (me && message.author_id === me.id) useUnreadStore.getState().clearChannel(channelId, serverId)
  else if (shouldCountUnread(message, me?.id, useActiveRoomStore.getState().active)) useUnreadStore.getState().add(channelId, serverId, unreadHit(message, serverId))
}

function countMessage(event: WsEvent, catchUp: UnreadCatchUp): void {
  const payload = event.payload as Payload
  const message = payload?.message
  if (!MESSAGE_EVENTS.has(event.type) || !message) return
  if (message.conversation_id) {
    const active = useActiveRoomStore.getState().active
    void useConversationsStore.getState().applyMessage(message, { myId: useAuthStore.getState().user?.id, active })
  } else if (message.channel_id) countChannelMessage(message, message.channel_id, payload?.server_id, catchUp)
}

/** Assina a sala de cada servidor (é por onde chegam as mensagens de canal) e sai das que a pessoa deixou. */
function useServerRooms(signedIn: boolean): void {
  const servers = useServersStore((s) => s.servers)
  const joined = useRef(new Set<string>())
  useEffect(() => {
    // Ao sair da conta a conexão fecha e esquece as salas sozinha.
    const wanted = new Set(signedIn ? servers.map((s) => s.id) : [])
    if (signedIn) {
      wanted.forEach((id) => realtime.subscribe(`server:${id}`))
      joined.current.forEach((id) => !wanted.has(id) && realtime.unsubscribe(`server:${id}`))
    }
    joined.current = wanted
  }, [signedIn, servers])
}

/**
 * Mantém as não lidas em dia com o app logado (não só nas telas de DM): carrega as conversas, conta as mensagens de
 * outras pessoas nos chats que não estão abertos e, ao abrir a conexão, o que chegou nos canais com o app fechado.
 */
export function useUnreadLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const load = useConversationsStore((s) => s.load)
  const catchUp = useUnreadCatchUp(signedIn)
  useServerRooms(signedIn)
  useUnreadPrune(signedIn)

  useEffect(() => {
    if (!signedIn) return
    void load()
    return onRealtimeReconnect(() => void load())
  }, [signedIn, load])

  useEffect(() => (signedIn ? onWsEvent((event) => countMessage(event, catchUp)) : undefined), [signedIn, catchUp])
}
