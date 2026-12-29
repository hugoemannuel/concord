// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/channelFeed.ts): membros, bloqueados e a volta da conexão vêm dos stores do app.
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import type { Message } from '../../chat/api/messages'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { createMessageFeed } from './bridge/messageFeed'
import type { BridgeEvent } from './bridge/protocol'

/** Onde o plugin está aberto. */
export interface PluginPlace {
  serverId: string
  channelId: string
  /** O nome que está no topo do canal (ou do tópico). */
  channelName: string
}

/** O nome que o servidor mostra: o apelido dali ou o de exibição. */
export function nameInServer(serverId: string, userId: string, fallback: string): string {
  const member = useServerMembersStore.getState().byServer[serverId]?.find((m) => m.user_id === userId)
  return member?.nickname || fallback
}

const isBlocked = (userId: string): boolean => useFriendsStore.getState().blocked.some((u) => u.id === userId)

const authorName = (m: Message): string => m.author?.display_name || m.author?.username || ''

interface StoragePayload {
  server_id?: string
  plugin_id?: string
  key?: string
  scope?: string
}

/** plugin:storage deste plugin neste servidor → o aviso que o SDK entende. */
export function storageChange(
  e: WsEvent,
  pluginId: string,
  serverId: string
): { chave: string; de: 'servidor' | 'pessoa' } | null {
  if (e.type !== 'plugin:storage') return null
  const p = (e.payload ?? {}) as StoragePayload
  if (p.plugin_id !== pluginId || p.server_id !== serverId || !p.key) return null
  return { chave: p.key, de: p.scope === 'me' ? 'pessoa' : 'servidor' }
}

/** Liga um plugin aberto às mensagens novas do canal e às mudanças do que ele guarda. */
export function subscribePlugin(
  pluginId: string,
  { serverId, channelId }: PluginPlace,
  emit: (event: BridgeEvent, data: unknown) => void
): () => void {
  const messageOf = createMessageFeed({
    channelId,
    isBlocked,
    nameOf: (m) => nameInServer(serverId, m.author_id, authorName(m))
  })
  const stopEvents = onWsEvent((e) => {
    const message = messageOf(e)
    if (message) emit('mensagem', message)
    const change = storageChange(e, pluginId, serverId)
    if (change) emit('armazenamento', change)
  })
  // O que mudou durante a queda não chegou: o SDK relê o que está ouvindo.
  const stopReconnect = onRealtimeReconnect(() => emit('armazenamento', { chave: '*' }))
  return () => {
    stopEvents()
    stopReconnect()
  }
}
