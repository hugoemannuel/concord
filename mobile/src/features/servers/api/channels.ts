import { request } from '../../../shared/api/client'
import type { ChannelOverwrite, OverwriteTarget } from '../lib/permissions'

export type ChannelType = 'text' | 'voice' | 'forum'

// alert_*: os canais de alerta do servidor dos devs (backend internal/alert, ADR 0071).
export type SystemChannelKind = 'maestro' | 'notices' | 'alert_infra' | 'alert_errors' | 'alert_quality' | 'alert_daily'

export interface Channel {
  id: string
  server_id: string
  name: string
  type: ChannelType
  /** Ordem por tipo (texto ou voz), a dos apps antigos; a da barra vem da organização. */
  position?: number
  /** Canal de sistema (#musica, #avisos e os de alerta): não pode ser editado, só movido. Apagar: lib/channelDeletion. */
  is_system?: boolean
  /** Qual canal de sistema é: "maestro" (#musica) ou "notices" (#avisos); null nos demais. */
  system_kind?: SystemChannelKind | null
  /** Canal da sala de um evento: só o evento o cria e apaga. */
  managed?: boolean
  /** Modo lento: intervalo mínimo (s) entre as mensagens de cada membro; 0 = desligado. */
  slowmode_seconds?: number
  /** Canal aceita visualização única (DM e grupo sempre aceitam). */
  allow_view_once?: boolean
  /** Prazo das mensagens temporárias do canal em segundos (null = desativado). */
  disappearing_seconds?: number | null
  /** Máximo de pessoas no canal de voz; 0/ausente = sem limite. */
  user_limit?: number
  /** Canal 18+: fica na lista, mas só abre depois do aviso de idade. */
  age_restricted?: boolean
  /** Sobrescritas de permissão do canal (o app calcula o que a pessoa pode, como o desktop). */
  overwrites?: ChannelOverwrite[] | null
  created_by: string
  created_at: string
  updated_at: string
}

// O servidor só manda os canais de fórum a quem pede (os apps antigos não os conhecem). A organização precisa do
// mesmo parâmetro da lista: a revisão dela muda com ele.
const WITH_FORUM = '?include=forum'

export function listChannels(serverId: string): Promise<Channel[]> {
  return request<Channel[]>(`/servers/${serverId}/channels${WITH_FORUM}`)
}

export interface ChannelCategory {
  id: string
  name: string
  position: number
  /** Quem vê a categoria (a categoria privada fecha o @everyone). */
  overwrites?: ChannelOverwrite[]
}

export interface ChannelPlacement {
  channel_id: string
  category_id: string | null
  position: number
  /** O canal segue as permissões da categoria dele. */
  synced?: boolean
}

/** A organização da barra, só com o que o membro pode ver (o servidor filtra). */
export interface ChannelLayout {
  categories: ChannelCategory[]
  channels: ChannelPlacement[]
  /** Identifica a lista lida: volta na gravação para o servidor recusar se ela mudou. */
  revision?: string
}

export function getChannelLayout(serverId: string): Promise<ChannelLayout> {
  return request<ChannelLayout>(`/servers/${serverId}/categories${WITH_FORUM}`)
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

export function createChannel(serverId: string, name: string, type: ChannelType = 'text', options: CreateChannelOptions = {}): Promise<Channel> {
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

export function updateChannel(serverId: string, channelId: string, input: UpdateChannelInput): Promise<Channel> {
  return request<Channel>(`/servers/${serverId}/channels/${channelId}`, { method: 'PUT', body: JSON.stringify(input) })
}

export function deleteChannel(serverId: string, channelId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/channels/${channelId}`, { method: 'DELETE' })
}

/** Libera ou nega permissões no canal para um cargo ou membro. */
export function setChannelOverwrite(serverId: string, channelId: string, targetType: OverwriteTarget, targetId: string, allow: number, deny: number): Promise<ChannelOverwrite> {
  return request<ChannelOverwrite>(`/servers/${serverId}/channels/${channelId}/overwrites/${targetType}/${targetId}`, { method: 'PUT', body: JSON.stringify({ allow, deny }) })
}

/** Volta o cargo/membro a herdar tudo do servidor neste canal. */
export function deleteChannelOverwrite(serverId: string, channelId: string, targetType: OverwriteTarget, targetId: string): Promise<void> {
  return request<void>(`/servers/${serverId}/channels/${channelId}/overwrites/${targetType}/${targetId}`, { method: 'DELETE' })
}
