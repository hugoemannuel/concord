import { request } from '../../../shared/api/client'
import { readPlugin, type Plugin, type PluginStatus } from './plugins'

export type PluginReportReason = 'golpe' | 'dados' | 'ofensivo' | 'quebrado' | 'outro'

/** Denúncia em aberto, como o time a vê. */
export interface PluginReport {
  id: string
  plugin_id: string
  plugin_name: string
  version: number
  reason: PluginReportReason
  details: string
  reporter_username: string
  created_at: string
}

export interface ReviewQueue {
  pending: Plugin[]
  reports: PluginReport[]
}

export async function fetchReviewQueue(): Promise<ReviewQueue> {
  const raw = await request<{ pending: Partial<Plugin>[]; reports: PluginReport[] }>('/plugins/review')
  return { pending: raw.pending.map((p) => readPlugin(p)), reports: raw.reports }
}

export async function searchPlugins(q: string): Promise<Plugin[]> {
  return (await request<Partial<Plugin>[]>(`/plugins/review/search?q=${encodeURIComponent(q)}`)).map((p) => readPlugin(p))
}

export interface ReviewDecision {
  status: PluginStatus
  note?: string
  /** A versão que o time abriu; o servidor recusa se o autor mandou outra no meio. */
  version?: number
}

export async function reviewPlugin(pluginId: string, decision: ReviewDecision): Promise<Plugin> {
  return readPlugin(
    await request<Partial<Plugin>>(`/plugins/${pluginId}/review`, { method: 'PATCH', body: JSON.stringify(decision) })
  )
}

export function resolvePluginReports(pluginId: string): Promise<void> {
  return request(`/plugins/${pluginId}/reports/resolve`, { method: 'POST' })
}

export function reportPlugin(pluginId: string, reason: PluginReportReason, details: string): Promise<void> {
  return request(`/plugins/${pluginId}/reports`, { method: 'POST', body: JSON.stringify({ reason, details }) })
}
