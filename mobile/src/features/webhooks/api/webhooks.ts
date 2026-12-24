// Cópia adaptada do desktop (frontend/src/renderer/src/features/webhooks/api/webhooks.ts).
import { rawRequest, request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import { keepWithId } from '../../../shared/lib/listGuards'

// Webhooks (backend/internal/webhook): um endereço que escreve num canal, sem login.

export interface Webhook {
  id: string
  server_id: string
  channel_id: string
  name: string
  avatar_url: string | null
  /** Só vem para quem gerencia o servidor. */
  token: string
  /** O endereço sem a origem: "/api/webhooks/<id>/<token>". */
  path: string
  created_by: { id: string; display_name: string } | null
  created_at: string
  last_used_at: string | null
}

export interface WebhookPatch {
  name?: string
  channel_id?: string
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })
const webhookPath = (id: string): string => `/webhooks/${encodeURIComponent(id)}`

export async function listServerWebhooks(serverId: string): Promise<Webhook[]> {
  return keepWithId<Webhook>(await request<unknown>(`/servers/${serverId}/webhooks`), 'id', 'webhooks')
}

export function createWebhook(channelId: string, name: string): Promise<Webhook> {
  return request<Webhook>(`/channels/${channelId}/webhooks`, json('POST', { name }))
}

export function updateWebhook(id: string, patch: WebhookPatch): Promise<Webhook> {
  return request<Webhook>(webhookPath(id), json('PATCH', patch))
}

export async function deleteWebhook(id: string): Promise<void> {
  await request<unknown>(webhookPath(id), { method: 'DELETE' })
}

/** Endereço novo: o antigo para de valer na hora. */
export function renewWebhookToken(id: string): Promise<Webhook> {
  return request<Webhook>(`${webhookPath(id)}/token`, { method: 'POST' })
}

export function uploadWebhookAvatar(id: string, file: UploadFile): Promise<Webhook> {
  return uploadFile<Webhook>(`${webhookPath(id)}/avatar`, file)
}

export function deleteWebhookAvatar(id: string): Promise<Webhook> {
  return request<Webhook>(`${webhookPath(id)}/avatar`, { method: 'DELETE' })
}

/** Manda uma mensagem pelo próprio endereço, sem login: testa o que o serviço de fora vai usar. */
export async function sendWebhookTest(webhook: Webhook, content: string): Promise<void> {
  await rawRequest<unknown>(webhook.path.replace(/^\/api/, ''), json('POST', { content }))
}
