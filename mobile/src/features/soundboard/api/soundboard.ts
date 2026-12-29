import { request } from '../../../shared/api/client'
import { API_BASE_URL } from '../../../shared/lib/config'

// Rotas da mesa de sons (backend/internal/soundboard). Enviar e apagar são os das expressões do servidor (features/expressions).

export interface SoundboardSound {
  id: string
  server_id: string
  name: string
  emoji?: string | null
  duration_ms: number
  uploader_id?: string
  uploader_name?: string
}

/** Favorito: pode ser de outro servidor (server_name diz de qual). */
export interface FavoriteSound extends SoundboardSound {
  server_name?: string
}

export interface ServerSounds {
  server_id: string
  server_name: string
  sounds: SoundboardSound[]
}

const FAVORITES = '/users/me/soundboard-favorites'

/** Os sons de todos os meus servidores, agrupados (servidor sem som não vem). */
export const listMySounds = (): Promise<ServerSounds[]> => request<ServerSounds[]>('/soundboard')

export const listFavoriteSounds = (): Promise<FavoriteSound[]> => request<FavoriteSound[]>(FAVORITES)

/** Favorita ou desfavorita; o servidor devolve a lista nova. */
export const setFavoriteSound = (soundId: string, favorite: boolean): Promise<FavoriteSound[]> =>
  request<FavoriteSound[]>(`${FAVORITES}/${encodeURIComponent(soundId)}`, { method: favorite ? 'PUT' : 'DELETE' })

/** Endereço do áudio: sem Bearer, com o token de mídia em ?token=. */
export const soundFileUrl = (soundId: string, mediaToken: string): string =>
  `${API_BASE_URL}/soundboard/${encodeURIComponent(soundId)}/file?token=${encodeURIComponent(mediaToken)}`
