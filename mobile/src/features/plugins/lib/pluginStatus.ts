// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/pluginStatus.ts): mantenha os dois iguais.
import type { Plugin } from '../api/plugins'

export type StatusTone = 'muted' | 'warning' | 'success' | 'danger'

export interface StatusView {
  label: string
  tone: StatusTone
}

const DRAFT: StatusView = { label: 'Só você', tone: 'muted' }

const VIEWS: Record<Plugin['status'], StatusView> = {
  draft: DRAFT,
  pending: { label: 'Esperando o time', tone: 'warning' },
  approved: { label: 'Na vitrine', tone: 'success' },
  rejected: { label: 'Recusado na vitrine', tone: 'danger' },
  removed: { label: 'Tirado do ar', tone: 'danger' }
}

/** O selo do plugin na lista do autor e do time. */
export function pluginStatus(p: Pick<Plugin, 'status' | 'link_enabled'>): StatusView {
  if (p.status === 'draft' && p.link_enabled) return { label: 'Com link', tone: 'muted' }
  return VIEWS[p.status] ?? DRAFT
}

/** Guardado na Salinha e ainda não aprovado pelo time. */
export const isUnverified = (p: Pick<Plugin, 'source' | 'status'>): boolean =>
  p.source === 'hosted' && p.status !== 'approved'

/** O que dizer depois de salvar: se já vale ou se espera o time. */
export function savedMessage(p: Pick<Plugin, 'version' | 'live_version'>): string {
  if (p.version === p.live_version) return `Versão ${p.version} salva.`
  return `Versão ${p.version} salva. Quem usa continua na ${p.live_version} até o time aprovar a nova.`
}
