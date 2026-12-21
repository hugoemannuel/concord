import type { WsEvent } from '../../../shared/api/ws'

interface EventDeps {
  /** O dono mudou as boas-vindas do servidor. */
  configChanged: (serverId: string) => void
  /** Avancei em outro aparelho. */
  memberChanged: (serverId: string) => void
}

/** Eventos das boas-vindas (o mesmo do boasVindasStart do desktop). */
export function handleBoasVindasEvent(event: WsEvent, deps: EventDeps): void {
  const serverId = (event.payload as { server_id?: string } | null | undefined)?.server_id
  if (!serverId) return
  if (event.type === 'boasvindas:config') deps.configChanged(serverId)
  if (event.type === 'boasvindas:member') deps.memberChanged(serverId)
}
