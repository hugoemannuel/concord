import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import type { SoundboardSound } from '../../soundboard/api/soundboard'
import type { ServerSticker } from '../../chat/api/stickers'

// Emojis e figurinhas do servidor nas configurações (enviar, renomear, apagar). Adaptado de
// frontend/.../emojis/api/emojis.ts, chat/api/stickers.ts e expressions/api/expressions.ts: mudou lá, mude aqui.

export type { ServerSticker }

/** Som da mesa de áudio, como a lista do servidor o manda. */
export interface ServerSound extends SoundboardSound {
  uploader_id: string
  uploader_name: string
}

export interface CustomEmoji {
  id: string
  server_id: string
  uploader_id: string
  uploader_name?: string
  name: string
  content_type: string
  size_bytes: number
  created_at: string
}

interface ServerEmojis {
  server_id: string
  emojis: CustomEmoji[]
}

type PathKind = 'emojis' | 'stickers' | 'soundboard'
const base = (serverId: string, kind: PathKind): string => `/servers/${encodeURIComponent(serverId)}/${kind}`
const item = (serverId: string, kind: PathKind, id: string): string => `${base(serverId, kind)}/${encodeURIComponent(id)}`

/** Os emojis do servidor (a API lista os de todos os servidores da pessoa numa consulta só). */
export async function fetchServerEmojis(serverId: string): Promise<CustomEmoji[]> {
  const groups = await request<ServerEmojis[]>('/emojis')
  return groups.find((g) => g.server_id === serverId)?.emojis ?? []
}

export function uploadServerEmoji(serverId: string, name: string, file: UploadFile): Promise<CustomEmoji> {
  return uploadFile<CustomEmoji>(base(serverId, 'emojis'), file, { name })
}

export function updateServerEmoji(serverId: string, emojiId: string, name: string): Promise<CustomEmoji> {
  return request<CustomEmoji>(item(serverId, 'emojis', emojiId), { method: 'PATCH', body: JSON.stringify({ name }) })
}

export function deleteServerEmoji(serverId: string, emojiId: string): Promise<void> {
  return request<void>(item(serverId, 'emojis', emojiId), { method: 'DELETE' })
}

export function uploadServerSticker(serverId: string, name: string, file: UploadFile): Promise<ServerSticker> {
  return uploadFile<ServerSticker>(base(serverId, 'stickers'), file, { name: name.trim() })
}

export function updateServerSticker(serverId: string, stickerId: string, name: string): Promise<ServerSticker> {
  return request<ServerSticker>(item(serverId, 'stickers', stickerId), { method: 'PATCH', body: JSON.stringify({ name: name.trim() }) })
}

export function deleteServerSticker(serverId: string, stickerId: string): Promise<void> {
  return request<void>(item(serverId, 'stickers', stickerId), { method: 'DELETE' })
}

export function fetchServerSounds(serverId: string): Promise<ServerSound[]> {
  return request<ServerSound[]>(base(serverId, 'soundboard'))
}

export function uploadServerSound(serverId: string, file: UploadFile, input: { name: string; emoji: string; duration_ms: number }): Promise<ServerSound> {
  const emoji = input.emoji.trim()
  return uploadFile<ServerSound>(base(serverId, 'soundboard'), file, { name: input.name.trim(), duration_ms: String(Math.round(input.duration_ms)), ...(emoji ? { emoji } : {}) })
}

/** Emoji vazio tira o emoji do som. */
export function updateServerSound(serverId: string, soundId: string, input: { name: string; emoji: string }): Promise<ServerSound> {
  return request<ServerSound>(item(serverId, 'soundboard', soundId), { method: 'PATCH', body: JSON.stringify({ name: input.name.trim(), emoji: input.emoji.trim() }) })
}

export function deleteServerSound(serverId: string, soundId: string): Promise<void> {
  return request<void>(item(serverId, 'soundboard', soundId), { method: 'DELETE' })
}
