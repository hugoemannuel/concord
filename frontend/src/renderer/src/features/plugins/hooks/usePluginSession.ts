import { useCallback, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../../servers/store/serverStore'
import { accountName } from '../../settings/lib/settingsNav'
import type { ServerPlugin } from '../api/plugins'
import type { EmitToPlugin } from '../components/PluginFrame'
import { createAppHost } from '../lib/bridge/appHost'
import type { PluginContext, PluginHost } from '../lib/bridge/methods'
import { allowSendAlways } from '../lib/bridge/sendConsent'
import { nameInServer, subscribePlugin, type PluginPlace } from '../lib/channelFeed'
import { DEFAULT_PANEL_SIZE, resizePanel, type PanelSize } from '../lib/panelSize'
import { useAsk } from './useAsk'

/** Um plugin aberto num canal: o que ele pode pedir, o tamanho e a pergunta na tela. */
export interface PluginSession {
  size: PanelSize
  createHost: (emit: EmitToPlugin) => PluginHost
  subscribe: (emit: EmitToPlugin) => () => void
  /** O texto que o plugin quer mandar, à espera da resposta. */
  sending: string | null
  answerSend: (send: boolean, always: boolean) => void
}

/** Os nomes na hora do pedido: canal e apelido podem ter mudado com o painel aberto. */
export function pluginContext({ serverId, channelId }: PluginPlace): PluginContext {
  const { currentServer, channels } = useServerStore.getState()
  const me = useAuthStore.getState().user
  const meId = me?.id ?? ''
  return {
    servidor: { id: serverId, nome: currentServer?.id === serverId ? currentServer.name : '' },
    canal: { id: channelId, nome: channels.find((c) => c.id === channelId)?.name ?? '' },
    pessoa: { id: meId, nome: nameInServer(serverId, meId, accountName(me)) }
  }
}

export function usePluginSession(plugin: ServerPlugin, place: PluginPlace): PluginSession {
  const { serverId, channelId } = place
  const { id, name, live_version: version } = plugin
  const [size, setSize] = useState<PanelSize>(DEFAULT_PANEL_SIZE)
  const { question, ask, answer } = useAsk<string>()

  const createHost = useCallback(
    () =>
      createAppHost({
        plugin: { id, name, version },
        context: () => pluginContext({ serverId, channelId }),
        confirmSend: ask,
        resize: (asked) => setSize((current) => resizePanel(current, asked))
      }),
    [id, name, version, serverId, channelId, ask]
  )
  const subscribe = useCallback(
    (emit: EmitToPlugin) => subscribePlugin(id, { serverId, channelId }, emit),
    [id, serverId, channelId]
  )

  return {
    size,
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
