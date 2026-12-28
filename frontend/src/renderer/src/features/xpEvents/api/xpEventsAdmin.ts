import { request } from '../../../shared/api/client'
import {
  parseAdminXpOverview,
  type AdminXpEvent,
  type AdminXpOverview,
  type RandomXpEventKind
} from '../lib/xpEventsAdmin'

export interface CreateAdminXpEventPayload {
  kind: RandomXpEventKind
  title?: string
  percent?: number
  starts_at?: string
  minutes: number
}

export interface UpdateAdminXpEventPayload {
  kind: RandomXpEventKind
  title?: string
  percent?: number
  starts_at: string
  minutes: number
}

export async function fetchAdminXpEvents(): Promise<AdminXpOverview> {
  return parseAdminXpOverview(await request<unknown>('/admin/xp-events'))
}

export function createAdminXpEvent(payload: CreateAdminXpEventPayload): Promise<AdminXpEvent> {
  return request<AdminXpEvent>('/admin/xp-events', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateAdminXpEvent(
  id: number,
  payload: UpdateAdminXpEventPayload
): Promise<AdminXpEvent> {
  return request<AdminXpEvent>(`/admin/xp-events/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  })
}

export function cancelAdminXpEvent(id: number): Promise<void> {
  return request<void>(`/admin/xp-events/${id}`, { method: 'DELETE' })
}
