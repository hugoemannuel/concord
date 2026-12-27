import { request } from '../../../shared/api/client'
import type { ChannelOverwrite, OverwriteTarget } from '../lib/permissions'

/** Fórum: a tela é uma lista de posts, não um chat (docs/adr/0115). */
export type ChannelType = 'text' | 'voice' | 'forum'

// alert_*: os canais de alerta do servidor dos devs (backend internal/alert, ADR 0071).
export type SystemChannelKind =
  | 'maestro'
  | 'notices'
  | 'alert_infra'
  | 'alert_errors'
  | 'alert_quality'
  | 'alert_daily'

export interface Channel {
  id: string
  server_id: string
  name: string
  type: ChannelType
  /** Ordem dentro da seção (texto ou voz); a lista já vem ordenada. */
  position?: number
  /** Canal de sistema (#musica, #avisos e os de alerta): não pode ser editado, só movido. Apagar: lib/channelDeletion. */
  is_system?: boolean
  /** Qual canal de sistema é: "maestro" (#musica) ou "notices" (#avisos); null nos demais. */
  system_kind?: SystemChannelKind | null
  /** Canal da sala de um evento: só o evento o cria e apaga. */
  managed?: boolean
  /** Modo lento: intervalo mínimo (s) entre as mensagens de cada membro; 0 = desligado. */
  slowmode_seconds?: number
  /** Prazo das mensagens temporárias do canal (s); null/ausente = desativadas. */
  disappearing_seconds?: number | null
  /** O canal aceita foto/vídeo de visualização única. */
  allow_view_once?: boolean
  /** Máximo de pessoas no canal de voz; 0/ausente = sem limite. */
  user_limit?: number
  /** Canal 18+: fica na lista, mas só abre depois do aviso de idade. */
  age_restricted?: boolean
  created_by: string
  created_at: string
  updated_at: string
  /** Sobrescritas de permissão do canal (privado = @everyone sem VIEW_CHANNEL). */
  overwrites?: ChannelOverwrite[]
}

/**
 * Pedidos da lista disparados no mesmo tick (o mesmo evento chama
 * serverStore.fetchChannels e chatStore.fetchChannelsForServers) viram um só.
 * Só junta no mesmo tick: um pedido mais antigo ainda no ar pode ter saído
 * antes da mudança que o evento avisa.
 */
const sameTick = new Map<string, Promise<Channel[]>>()

/**
 * Com os fóruns (`include=forum`): sem o parâmetro o servidor os esconde, para os
 * apps que não os conhecem. As categorias pedem igual, senão a revisão não bate.
 */
export function listChannels(serverId: string): Promise<Channel[]> {
  const pending = sameTick.get(serverId)
  if (pending) return pending
  const promise = request<Channel[]>(`/servers/${serverId}/channels?include=forum`)
  sameTick.set(serverId, promise)
  queueMicrotask(() => sameTick.delete(serverId))
  return promise
}

export interface CreateChannelOptions {
  /** Categoria escolhida no formulário; ausente = sem categoria. */
  categoryId?: string
  /** Canal privado: só os cargos de roleIds (e quem criou) veem. */
  private?: boolean
  roleIds?: string[]
  /** Máximo de pessoas no canal de voz (0/ausente = sem limite). */
  userLimit?: number
  /** Canal 18+. */
  ageRestricted?: boolean
}

export function createChannel(
  serverId: string,
  name: string,
  type: ChannelType = 'text',
  options: CreateChannelOptions = {}
): Promise<Channel> {
  return request<Channel>(`/servers/${serverId}/channels`, {
    method: 'POST',
    body: JSON.stringify({
      name,
      type,
      ...(options.categoryId ? { category_id: options.categoryId } : {}),
      ...(options.private ? { private: true, role_ids: options.roleIds ?? [] } : {}),
      ...(options.userLimit ? { user_limit: options.userLimit } : {}),
      ...(options.ageRestricted ? { age_restricted: true } : {})
    })
  })
}

/** Libera/nega permissões no canal para um cargo ou membro (MANAGE_ROLES no canal). */
export function setChannelOverwrite(
  serverId: string,
  channelId: string,
  targetType: OverwriteTarget,
  targetId: string,
  allow: number,
  deny: number
): Promise<ChannelOverwrite> {
  return request<ChannelOverwrite>(
    `/servers/${serverId}/channels/${channelId}/overwrites/${targetType}/${targetId}`,
    { method: 'PUT', body: JSON.stringify({ allow, deny }) }
  )
}

/** Volta o cargo/membro a herdar tudo do servidor neste canal. */
export function deleteChannelOverwrite(
  serverId: string,
  channelId: string,
  targetType: OverwriteTarget,
  targetId: string
): Promise<void> {
  return request<void>(
    `/servers/${serverId}/channels/${channelId}/overwrites/${targetType}/${targetId}`,
    { method: 'DELETE' }
  )
}

/** O que a edição do canal muda (sem slowmode_seconds, o modo lento fica como está). */
export interface UpdateChannelInput {
  name: string
  slowmode_seconds?: number
  /** 0 desliga; ausente deixa como está. */
  disappearing_seconds?: number
  allow_view_once?: boolean
  /** 0 tira o limite; ausente deixa como está. */
  user_limit?: number
  age_restricted?: boolean
}

export function updateChannel(
  serverId: string,
  channelId: string,
  input: UpdateChannelInput
): Promise<Channel> {
  return request<Channel>(`/servers/${serverId}/channels/${channelId}`, {
    method: 'PUT',
    body: JSON.stringify(input)
  })
}

export function deleteChannel(serverId: string, channelId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/channels/${channelId}`, {
    method: 'DELETE'
  })
}

/**
 * Nova ordem dos canais de um tipo (dono/moderadores). `requestId` volta no
 * evento channel:reorder do WS, para quem pediu reconhecer o próprio eco.
 */
export function reorderChannels(
  serverId: string,
  type: ChannelType,
  channelIds: string[],
  requestId?: string
): Promise<{ type: ChannelType; channel_ids: string[] }> {
  return request(`/servers/${serverId}/channels/order`, {
    method: 'PUT',
    body: JSON.stringify({ type, channel_ids: channelIds, request_id: requestId })
  })
}
