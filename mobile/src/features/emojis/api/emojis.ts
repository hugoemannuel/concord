import { request } from '../../../shared/api/client'
import type { EmojiGroup } from '../lib/customEmojiSections'

/** Os emojis de todos os meus servidores, agrupados (backend/internal/expression). */
export const fetchMyEmojis = (): Promise<EmojiGroup[]> => request<EmojiGroup[]>('/emojis')
