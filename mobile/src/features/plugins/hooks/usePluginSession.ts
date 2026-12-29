// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/hooks/usePluginSession.ts): em tela cheia o plugin não muda de tamanho.
import { useCallback } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { ServerPlugin } from '../api/plugins'
import { createAppHost } from '../lib/bridge/appHost'
import type { PluginContext, PluginHost } from '../lib/bridge/methods'
import type { BridgeEvent } from '../lib/bridge/protocol'
import { allowSendAlways } from '../lib/bridge/sendConsent'
import { nameInServer, subscribePlugin, type PluginPlace } from '../lib/channelFeed'
import { useAsk } from './useAsk'

export type EmitToPlugin = (event: BridgeEvent, data: unknown) => void

/** Um plugin aberto num canal: o que ele pode pedir e a pergunta na tela. */
export interface PluginSession {
  createHost: () => PluginHost
  subscribe: (emit: EmitToPlugin) => () => void
  /** O texto que o plugin quer mandar, à espera da resposta. */
  sending: string | null
  answerSend: (send: boolean, always: boolean) => void
}

/** Os nomes na hora do pedido: o apelido pode ter mudado com o plugin aberto. */
export function pluginContext({ serverId, channelId, channelName }: PluginPlace): PluginContext {
  const me = useAuthStore.getState().user
  const meId = me?.id ?? ''
  return {
    servidor: { id: serverId, nome: useServersStore.getState().servers.find((s) => s.id === serverId)?.name ?? '' },
    canal: { id: channelId, nome: channelName },
    pessoa: { id: meId, nome: nameInServer(serverId, meId, me?.display_name || me?.username || '') }
  }
}

export function usePluginSession(plugin: ServerPlugin, place: PluginPlace): PluginSession {
  const { id, name, live_version: version } = plugin
  const { question, ask, answer } = useAsk<string>()

  const createHost = useCallback(
    () => createAppHost({ plugin: { id, name, version }, context: () => pluginContext(place), confirmSend: ask, resize: () => undefined }),
    [id, name, version, place, ask]
  )
  const subscribe = useCallback((emit: EmitToPlugin) => subscribePlugin(id, place, emit), [id, place])

  return {
    createHost,
    subscribe,
    sending: question,
    answerSend(send, always) {
      const userId = useAuthStore.getState().user?.id
      if (send && always && userId) allowSendAlways({ userId, pluginId: id, version })
      answer(send)
    }
  }
}
