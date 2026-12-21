import { primaryChannelId } from './primaryChannel'

interface ChannelLike {
  id: string
  server_id: string
  type: string
  created_at?: string
}

/**
 * Canal de texto que abre ao entrar num servidor sem canal na rota: o último
 * visitado (se ainda existe), senão o principal/primeiro de texto. Só olha
 * canais do próprio servidor — a lista do store pode ainda ser do servidor
 * anterior enquanto a nova carrega, e usá-la abria o chat do servidor errado.
 */
export function resolveServerChannel(
  serverId: string,
  server: { id: string; primary_channel_id?: string | null } | null | undefined,
  channels: ChannelLike[],
  lastVisitedId?: string | null
): string | null {
  const own = channels.filter((c) => c.server_id === serverId)
  if (own.length === 0) return null
  if (lastVisitedId && own.some((c) => c.id === lastVisitedId && c.type !== 'voice')) {
    return lastVisitedId
  }
  return primaryChannelId(server?.id === serverId ? server : null, own)
}

const lastVisited = new Map<string, string>()

export function rememberServerChannel(serverId: string, channelId: string): void {
  lastVisited.set(serverId, channelId)
}

/**
 * A rota do canal que abre ao entrar no servidor sem canal na rota (null: nenhum de
 * texto). Só canais dele: `channels` ainda é o do anterior até a busca voltar.
 */
export function landingPath(
  server: { id: string; primary_channel_id?: string | null },
  channels: ChannelLike[]
): string | null {
  const target = resolveServerChannel(server.id, server, channels, lastServerChannel(server.id))
  return target && `/servers/${server.id}/channels/${target}`
}

/** Guarda o canal aberto (texto ou fórum; o de voz não) para voltar nele ao reabrir o servidor. */
export function rememberVisited(serverId: string, channelId: string, channels: ChannelLike[]): void {
  const channel = channels.find((c) => c.id === channelId && c.server_id === serverId)
  if (channel && channel.type !== 'voice') rememberServerChannel(serverId, channelId)
}

export function lastServerChannel(serverId: string): string | null {
  return lastVisited.get(serverId) ?? null
}
