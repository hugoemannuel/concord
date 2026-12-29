import { request } from '../../../shared/api/client'
import type { MatchKind, SeatView, ServerRef } from './salinhas'

export interface CreatorRef {
  id: string
  username: string
  display_name: string
  avatar_url: string
}

export interface AdminMatchRow {
  id: string
  kind: MatchKind
  status: 'open' | 'cancelled' | 'ended'
  game: string
  note: string
  team_size: number
  starts_at: string
  created_at: string
  server: ServerRef
  challenger: ServerRef | null
  channel_name: string
  creator: CreatorRef
  seats_taken: number
  seats_placeholder: number
}

export interface AdminMatchDetail extends AdminMatchRow {
  seats: SeatView[]
  post_count: number
}

export interface AdminMatchPage {
  items: AdminMatchRow[]
  has_more: boolean
}

export interface AdminMatchActionResult {
  changed: boolean
  posts_deleted: number
}

export interface AdminMatchQuery {
  q?: string
  status?: string
  kind?: string
  page?: number
}

const BASE = '/api/admin/salinhas'

export function buildAdminMatchPath(query: AdminMatchQuery): string {
  const params = new URLSearchParams()
  if (query.q?.trim()) params.set('q', query.q.trim())
  if (query.status) params.set('status', query.status)
  if (query.kind) params.set('kind', query.kind)
  if (query.page && query.page > 1) params.set('pagina', String(query.page))
  const qs = params.toString()
  return qs ? `${BASE}?${qs}` : BASE
}

export function fetchAdminMatches(query: AdminMatchQuery): Promise<AdminMatchPage> {
  return request(buildAdminMatchPath(query))
}

export function fetchAdminMatchDetail(id: string): Promise<AdminMatchDetail> {
  return request(`${BASE}/${encodeURIComponent(id)}`)
}

export function cancelAdminMatch(
  id: string,
  body: { motivo: string; apagar_posts: boolean }
): Promise<AdminMatchActionResult> {
  return request(`${BASE}/${encodeURIComponent(id)}/cancelar`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export function deleteAdminMatch(
  id: string,
  body: { motivo: string }
): Promise<AdminMatchActionResult> {
  return request(`${BASE}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: JSON.stringify(body)
  })
}
