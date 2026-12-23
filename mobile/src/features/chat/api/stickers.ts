import { request } from '../../../shared/api/client'

export interface ServerSticker {
  id: string
  server_id: string
  uploader_id: string
  uploader_name?: string
  name: string
  content_type: string
  size_bytes: number
  created_at: string
}

/** Um pacote de figurinhas do app: não é de servidor (`server_id` vem vazio) e qualquer conta usa. */
export interface StickerPack {
  id: string
  name: string
  stickers: ServerSticker[]
}

/** Os pacotes do app na temporada (fora dela, lista vazia). */
export function fetchStickerPacks(): Promise<StickerPack[]> {
  return request<StickerPack[]>('/stickers/packs')
}

export function fetchServerStickers(serverId: string): Promise<ServerSticker[]> {
  return request<ServerSticker[]>(`/servers/${encodeURIComponent(serverId)}/stickers`)
}
