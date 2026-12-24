import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { onReconnected } from './onReconnected'
import type { Message } from '../../chat/api/messages'
import { useFriendStore } from '../../friends/store/friendStore'
import { useServerStore } from '../../servers/store/serverStore'
import { createMessageFeed } from './bridge/messageFeed'
import type { BridgeEvent } from './bridge/protocol'

/** Onde o plugin está aberto. */
export interface PluginPlace {
  serverId: string
  channelId: string
}

/** O nome que o servidor mostra: o apelido dali ou o de exibição. */
export function nameInServer(serverId: string, userId: string, fallback: string): string {
  return useServerStore.getState().nicknames?.[serverId]?.[userId] ?? fallback
}

const isBlocked = (userId: string): boolean => useFriendStore.getState().blocked.some((u) => u.id === userId)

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
  const stopReconnect = onReconnected(() => emit('armazenamento', { chave: '*' }))
  return () => {
    stopEvents()
    stopReconnect()
  }
}
