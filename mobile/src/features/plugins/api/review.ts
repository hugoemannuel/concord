// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/api/review.ts): só a denúncia; a área do time fica no computador.
import { request } from '../../../shared/api/client'

export type PluginReportReason = 'golpe' | 'dados' | 'ofensivo' | 'quebrado' | 'outro'

export function reportPlugin(pluginId: string, reason: PluginReportReason, details: string): Promise<void> {
  return request(`/plugins/${pluginId}/reports`, { method: 'POST', body: JSON.stringify({ reason, details }) })
}
