import { request } from '../../../shared/api/client'
import { keepWithId } from '../../../shared/lib/listGuards'
import { uploadImage } from '../../profile/api/users'

// Bots da comunidade (backend/internal/botapp): os meus, a vitrine e os
// instalados em cada servidor.

export type BotVisibility = 'private' | 'public'
/** Vitrine: fora, na fila do time, aprovado ou recusado. */
export type BotListing = 'none' | 'pending' | 'approved' | 'rejected'

/** O que qualquer pessoa vê de um bot. */
export interface PublicBot {
  id: string
  username: string
  name: string
  avatar_url: string | null
  banner_url: string | null
  accent_color: string | null
  bio: string
  description: string
  owner: { id: string; display_name: string } | null
  visibility: BotVisibility
  /** Pede para ler as mensagens dos canais que enxerga. */
  reads_messages: boolean
  default_permissions: number
  /** Passou pela revisão do time. */
  verified: boolean
  server_count: number
  created_at: string
}

/** A ficha inteira: só o dono e o time. */
export interface Bot extends PublicBot {
  owner_id: string | null
  listing: BotListing
  listing_note: string | null
  interactions_url: string | null
  /** O endereço falhou demais e foi desligado; salvar de novo religa. */
  interactions_disabled_at?: string | null
  /** A última falha do endereço, em português. */
  interactions_error?: string | null
  public_key: string
  suspended: boolean
  updated_at: string
}

export interface BotPatch {
  name?: string
  description?: string
  bio?: string
  /** '' tira a cor. */
  accent_color?: string
  visibility?: BotVisibility
  reads_messages?: boolean
  default_permissions?: number
  /** '' tira o endereço. */
  interactions_url?: string
}

/** Um servidor em que a pessoa pode instalar o bot; `permissions` são as dela. */
export interface InstallTarget {
  id: string
  name: string
  icon_url: string | null
  installed: boolean
  permissions: number
}

export interface InstalledBot {
  bot: PublicBot
  role_id: string | null
  permissions: number
  reads_messages: boolean
  installed_by: string | null
  installed_at: string
}

export interface InstallInput {
  permissions: number
  /** O aceite de quem instala: sem ele o bot não lê as mensagens. */
  reads_messages: boolean
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })
const botPath = (botId: string): string => `/bots/${encodeURIComponent(botId)}`
const installPath = (serverId: string, botId: string): string => `/servers/${serverId}/bots/${botId}`

export async function listMyBots(): Promise<Bot[]> {
  return keepWithId<Bot>(await request<unknown>('/bots'), 'id', 'bots')
}

/** O token vem uma vez só. */
export function createBot(name: string): Promise<{ bot: Bot; token: string }> {
  return request('/bots', json('POST', { name }))
}

export function getBot(botId: string): Promise<PublicBot> {
  return request<PublicBot>(botPath(botId))
}

export function updateBot(botId: string, patch: BotPatch): Promise<Bot> {
  return request<Bot>(botPath(botId), json('PATCH', patch))
}

export function deleteBot(botId: string): Promise<void> {
  return request<void>(botPath(botId), { method: 'DELETE' })
}

/** Troca o token: o antigo para de valer na hora. */
export function newBotToken(botId: string): Promise<{ token: string }> {
  return request(`${botPath(botId)}/token`, { method: 'POST' })
}

export type BotImage = 'avatar' | 'banner'

export function uploadBotImage(botId: string, kind: BotImage, file: Blob, staticFrame?: Blob): Promise<Bot> {
  return uploadImage<Bot>(`${botPath(botId)}/${kind}`, kind, file, staticFrame)
}

export function deleteBotImage(botId: string, kind: BotImage): Promise<Bot> {
  return request<Bot>(`${botPath(botId)}/${kind}`, { method: 'DELETE' })
}

export async function listDirectory(query: string): Promise<PublicBot[]> {
  return keepWithId<PublicBot>(
    await request<unknown>(`/bots/directory?q=${encodeURIComponent(query)}`),
    'id',
    'bots-directory'
  )
}

export function requestListing(botId: string): Promise<Bot> {
  return request<Bot>(`${botPath(botId)}/listing`, { method: 'POST' })
}

export function withdrawListing(botId: string): Promise<Bot> {
  return request<Bot>(`${botPath(botId)}/listing`, { method: 'DELETE' })
}

/** A fila do time. */
export async function listPendingBots(): Promise<Bot[]> {
  return keepWithId<Bot>(await request<unknown>('/bots/directory/pending'), 'id', 'bots-pending')
}

export function reviewListing(botId: string, status: 'approved' | 'rejected', note: string): Promise<Bot> {
  return request<Bot>(`${botPath(botId)}/listing/review`, json('PATCH', { status, note }))
}

export async function listInstallTargets(botId: string): Promise<InstallTarget[]> {
  return keepWithId<InstallTarget>(await request<unknown>(`${botPath(botId)}/servers`), 'id', 'bots-targets')
}

export function listInstalledBots(serverId: string): Promise<InstalledBot[]> {
  return request<InstalledBot[]>(`/servers/${serverId}/bots`)
}

/** Instala ou, se o bot já está lá, muda o que ele pode. */
export function installBot(serverId: string, botId: string, input: InstallInput): Promise<InstalledBot> {
  return request<InstalledBot>(installPath(serverId, botId), json('PUT', input))
}

export function uninstallBot(serverId: string, botId: string): Promise<void> {
  return request<void>(installPath(serverId, botId), { method: 'DELETE' })
}
