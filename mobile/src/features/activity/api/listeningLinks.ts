import { request } from '../../../shared/api/client'
import type { DirectLinks } from '../lib/listeningLinks'

/** Links diretos da faixa em cada serviço (o servidor busca e guarda em cache). */
export async function fetchDirectLinks(title: string, artist?: string): Promise<DirectLinks> {
  const by = artist?.trim() ? `&artist=${encodeURIComponent(artist.trim())}` : ''
  const body = await request<{ links?: DirectLinks }>(`/music/links?title=${encodeURIComponent(title.trim())}${by}`)
  return body.links ?? {}
}
