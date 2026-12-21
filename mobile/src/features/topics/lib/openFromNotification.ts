import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import { channelRoute, topicRoute, type AppRoute } from './topicRoutes'

export interface OpenTopicDeps {
  push: (route: AppRoute) => void
  /** O canal, fórum ou tópico da tela da frente (ver roomOfRoute). */
  front: () => string | undefined
  findChannel: (serverId: string, channelId: string) => Promise<Pick<Channel, 'id' | 'name' | 'type'> | undefined>
}

const ROOM_ROUTES = /^(.*\/)?(topico\/\[topicId\]|canal\/\[channelId\]|forum\/\[channelId\](\/index)?)$/

/**
 * A sala da tela da frente, pela rota e não pelo chat ativo: com o perfil ou a chamada por cima, o chat continua
 * montado, mas a pessoa não o está vendo.
 */
export function roomOfRoute(route: { name: string; params?: object } | undefined): string | undefined {
  if (!route || !ROOM_ROUTES.test(route.name)) return undefined
  const { topicId, channelId } = (route.params ?? {}) as { topicId?: string; channelId?: string }
  return topicId ?? channelId
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '')

/** O push de tópico (mensagem ou lembrete) traz o canal pai; o de canal comum, não. */
export const isTopicNotification = (data: Record<string, unknown> | undefined): boolean => (data?.type === 'mention' || data?.type === 'reminder') && text(data.parent_id) !== ''

/**
 * Toque na notificação de um tópico: abre o canal pai (ou o fórum) e, por cima, o tópico, para o voltar cair no
 * canal. Quem já está no canal só abre o tópico; quem já está no tópico fica onde está.
 */
export async function openTopicFromNotification(data: Record<string, unknown>, { push, front, findChannel }: OpenTopicDeps): Promise<void> {
  const topic = { id: text(data.channel_id), name: text(data.name), serverId: text(data.server_id), parentId: text(data.parent_id) }
  const openId = front()
  if (!topic.id || openId === topic.id) return
  if (openId !== topic.parentId) {
    const parent = await findChannel(topic.serverId, topic.parentId)
    if (parent) push(channelRoute({ ...parent, serverId: topic.serverId }))
  }
  push(topicRoute(topic))
}

/** Quanto o toque espera pela lista de canais antes de abrir só o tópico. */
const FIND_TIMEOUT_MS = 4000

/** O canal do servidor; com o app recém-aberto, espera a lista de canais chegar. */
export async function findServerChannel(serverId: string, channelId: string): Promise<Channel | undefined> {
  const find = (): Channel | undefined => useServersStore.getState().channelsByServer[serverId]?.find((c) => c.id === channelId)
  if (!find() && serverId) {
    await Promise.race([useServersStore.getState().loadChannels(serverId), new Promise((resolve) => setTimeout(resolve, FIND_TIMEOUT_MS))])
  }
  return find()
}
