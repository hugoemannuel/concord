// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/serverRailView.ts, com o folderRailView do serverRailLayout.ts): mantenha iguais.
export interface ServerRailView {
  /** Ícone apagado (servidor silenciado sem nada a destacar). */
  dimmed: boolean
  /** Número do selo vermelho; 0 = sem selo. */
  badge: number
  /** Selo de voz: eu estou na call ('mine'), há gente nela ('active') ou nada. */
  voice: 'mine' | 'active' | null
  /** Pedidos de entrada esperando resposta (só em servidor que eu gerencio). */
  requests: number
}

// O que o ícone de um servidor na barra lateral mostra, a partir do estado bruto.
export function serverRailView(s: {
  muted: boolean
  isActive: boolean
  /** Contagens ainda não carregadas chegam undefined. */
  mentions: number | undefined
  unread: number | undefined
  inMyCall: boolean
  hasCall: boolean
  requests?: number
}): ServerRailView {
  const mentions = s.mentions ?? 0
  const unread = s.muted ? 0 : (s.unread ?? 0)
  const requests = s.requests ?? 0
  const voice = s.inMyCall ? 'mine' : s.hasCall ? 'active' : null
  return {
    dimmed: s.muted && !s.isActive && mentions === 0 && requests === 0,
    badge: mentions > 0 ? mentions : unread,
    voice,
    requests
  }
}

function resolveFolderVoice(views: readonly ServerRailView[]): 'mine' | 'active' | null {
  if (views.some((v) => v.voice === 'mine')) return 'mine'
  if (views.some((v) => v.voice === 'active')) return 'active'
  return null
}

/** Selos agregados de uma pasta recolhida a partir dos servidores dentro dela. */
export function folderRailView(
  views: readonly ServerRailView[],
  anyActive: boolean
): ServerRailView {
  const badge = views.reduce((sum, v) => sum + v.badge, 0)
  const allDimmed = views.length > 0 && views.every((v) => v.dimmed)
  return {
    dimmed: !anyActive && allDimmed,
    badge,
    voice: resolveFolderVoice(views),
    requests: views.reduce((sum, v) => sum + v.requests, 0)
  }
}
