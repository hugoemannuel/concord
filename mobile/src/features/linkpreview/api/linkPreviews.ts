import { request } from '../../../shared/api/client'
import { API_BASE_URL } from '../../../shared/lib/config'
import type { RoomRef } from '../../chat/api/messageActions'
import type { Message } from '../../chat/api/messages'

/** Cartão de prévia de um link (internal/linkpreview no backend). */
export interface LinkPreview {
  url: string
  site_name?: string
  title?: string
  description?: string
  /** Imagem baixada pelo servidor (o site do link não vê quem lê). */
  image_id?: string
  /** theme-color do site (#rgb/#rrggbb), para a faixa do cartão. */
  color?: string
  /** Vídeo do YouTube. */
  youtube_id?: string
}

/** A prévia do link, ou null quando a página não tem cartão (204). */
export async function getLinkPreview(url: string): Promise<LinkPreview | null> {
  const preview = await request<LinkPreview | undefined>(`/link-previews?url=${encodeURIComponent(url)}`)
  return preview ?? null
}

/** Endereço da imagem do cartão (rota pública). */
export function linkPreviewImageUrl(imageId: string): string {
  return `${API_BASE_URL}/link-previews/image/${encodeURIComponent(imageId)}`
}

/** Tira as prévias de link de uma mensagem sua. */
export function suppressEmbeds(room: RoomRef, messageId: string): Promise<Message> {
  const base = room.kind === 'channel' ? `/channels/${room.id}` : `/conversations/${room.id}`
  return request<Message>(`${base}/messages/${messageId}/suppress-embeds`, { method: 'POST' })
}
