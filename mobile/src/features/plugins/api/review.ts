// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/api/review.ts): a denúncia, a fila do time e o código de uma versão (no desktop, em authoring.ts).
import { request } from '../../../shared/api/client'
import type { PluginPermission } from '../lib/permissions'
import { knownPermissions, readPlugin, type Plugin, type PluginStatus } from './plugins'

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
  return readPlugin(await request<Partial<Plugin>>(`/plugins/${pluginId}/review`, { method: 'PATCH', body: JSON.stringify(decision) }))
}

export function resolvePluginReports(pluginId: string): Promise<void> {
  return request(`/plugins/${pluginId}/reports/resolve`, { method: 'POST' })
}

export function reportPlugin(pluginId: string, reason: PluginReportReason, details: string): Promise<void> {
  return request(`/plugins/${pluginId}/reports`, { method: 'POST', body: JSON.stringify({ reason, details }) })
}

/** Uma versão da página guardada na Salinha, com o código. */
export interface PluginCode {
  name: string
  description: string
  permissions: PluginPermission[]
  html: string
}

export async function fetchPluginCode(pluginId: string, version: number): Promise<PluginCode> {
  const raw = await request<Omit<PluginCode, 'permissions'> & { permissions?: string[] }>(`/plugins/${encodeURIComponent(pluginId)}/versions/${version}`)
  return { ...raw, permissions: knownPermissions(raw.permissions) }
}
