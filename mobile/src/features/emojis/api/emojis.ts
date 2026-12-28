import { request } from '../../../shared/api/client'
import type { BasePack } from '../lib/baseEmojis'
import type { PickerEmoji } from '../lib/customEmoji'

/** Os emojis de um servidor de que a pessoa é membro. */
export interface ServerEmojis {
  server_id: string
  server_name: string
  server_icon_url?: string | null
  emojis: PickerEmoji[]
}

/** Os emojis de todos os meus servidores, agrupados (backend/internal/emoji). */
export const fetchMyEmojis = (): Promise<ServerEmojis[]> => request<ServerEmojis[]>('/emojis')

/** Os emojis comuns, por categoria e com as palavras da busca em português. */
export const fetchBasePack = (): Promise<BasePack> => request<BasePack>('/emojis/base')
