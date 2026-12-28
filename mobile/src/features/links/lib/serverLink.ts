import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useServersStore } from '../../servers/store/serversStore'
import { findServerChannel } from '../../topics/lib/openFromNotification'
import { channelRoute, topicRoute, type AppRoute } from '../../topics/lib/topicRoutes'

export interface ServerLink {
  serverId: string
  channelId?: string
  topicId?: string
}

/** Para onde o link leva: uma sala, a tela inicial (já no servidor) ou um aviso do que faltou. */
export type ServerLinkTarget = { route: AppRoute } | { home: true; notice?: string } | { notice: string }

async function knownServers(): Promise<{ failed: boolean; ids: string[] }> {
  if (useServersStore.getState().status !== 'ready') await useServersStore.getState().load()
  const { servers, status } = useServersStore.getState()
  return { failed: status === 'error', ids: servers.map((s) => s.id) }
}

/** O canal de voz não tem tela própria no celular: a lista do servidor já mostra quem está nele. */
async function channelTarget(serverId: string, channelId: string): Promise<ServerLinkTarget> {
  const channel = await findServerChannel(serverId, channelId)
  if (!channel) return { home: true, notice: 'Esse canal não existe ou você não tem acesso a ele.' }
  return channel.type === 'voice' ? { home: true } : { route: channelRoute({ ...channel, serverId }) }
}

/** Abre o servidor do link no trilho e diz qual tela mostrar. */
export async function openServerLink({ serverId, channelId, topicId }: ServerLink): Promise<ServerLinkTarget> {
  const { failed, ids } = await knownServers()
  if (failed) return { notice: 'Não foi possível abrir o link. Confira a internet e tente de novo.' }
  if (!ids.includes(serverId)) return { notice: 'Você não faz parte deste servidor.' }
  useSelectedServerStore.getState().select(serverId)
  if (topicId) return { route: topicRoute({ id: topicId, serverId, parentId: channelId }) }
  return channelId ? channelTarget(serverId, channelId) : { home: true }
}
