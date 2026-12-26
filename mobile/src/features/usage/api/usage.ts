import { request } from '../../../shared/api/client'
import type { UsageReport } from '../lib/usageCounter'

/** Contagem do uso (backend: internal/usageobs, docs/adr/0137), a mesma rota do desktop. */
export function postUsage(report: UsageReport): Promise<void> {
  return request<void>('/obs/usage', { method: 'POST', body: JSON.stringify(report) })
}
