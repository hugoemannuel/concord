// Porte do desktop (frontend/src/renderer/src/features/plugins/lib/pluginStatus.ts).
import type { Plugin } from '../api/plugins'

export interface StatusView {
  label: string
  tone: 'neutral' | 'warning' | 'good' | 'danger'
}

const DRAFT: StatusView = { label: 'Só você', tone: 'neutral' }

const VIEWS: Record<Plugin['status'], StatusView> = {
  draft: DRAFT,
  pending: { label: 'Esperando o time', tone: 'warning' },
  approved: { label: 'Na vitrine', tone: 'good' },
  rejected: { label: 'Recusado na vitrine', tone: 'danger' },
  removed: { label: 'Tirado do ar', tone: 'danger' }
}

/** O selo do plugin na lista do autor e do time. */
export function pluginStatus(p: Pick<Plugin, 'status' | 'link_enabled'>): StatusView {
  if (p.status === 'draft' && p.link_enabled) return { label: 'Com link', tone: 'neutral' }
  return VIEWS[p.status] ?? DRAFT
}
