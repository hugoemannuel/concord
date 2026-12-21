import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { createSpreadRefresh } from '../../servers/lib/spreadRefresh'
import { useBoasVindasStore } from '../store/boasVindasStore'

interface EventDeps {
  /** O dono mudou as boas-vindas do servidor. */
  configChanged: (serverId: string) => void
  /** Avancei em outro aparelho. */
  memberChanged: (serverId: string) => void
}

export function handleBoasVindasEvent(event: WsEvent, deps: EventDeps): void {
  const serverId = (event.payload as { server_id?: string } | null | undefined)?.server_id
  if (!serverId) return
  const type: string = event.type
  if (type === 'boasvindas:config') deps.configChanged(serverId)
  if (type === 'boasvindas:member') deps.memberChanged(serverId)
}

/**
 * Liga as boas-vindas ao WebSocket. Chamado uma vez na entrada do app; devolve o
 * "desligar". A mudança do dono chega a todo o servidor: as releituras se espalham.
 */
export function startBoasVindas(): () => void {
  const spread = createSpreadRefresh({ maxDelayMs: 1500 })
  const quietly = (reading: Promise<void>): void => void reading.catch(() => {})
  return onWsEvent((event) =>
    handleBoasVindasEvent(event, {
      configChanged: (id) => spread(id, () => quietly(useBoasVindasStore.getState().configChanged(id))),
      memberChanged: (id) => {
        const store = useBoasVindasStore.getState()
        if (store.byServer[id]) quietly(store.refresh(id))
      }
    })
  )
}
