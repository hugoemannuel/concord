import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useServersStore } from '../../servers/store/serversStore'
import { guestEventAction, visitEndedMessage, type GuestEventAction } from '../lib/guestEvents'
import { useGuestRosterStore } from './guestRosterStore'
import { useGuestSessionStore } from './guestSessionStore'
import { useGuestVisitsStore } from './guestVisitsStore'

type Of<K extends GuestEventAction['kind']> = Extract<GuestEventAction, { kind: K }>

const withoutAccount = (): boolean => useAuthStore.getState().status === 'guest'

/**
 * Virei membro do servidor da visita: ela sai do trilho, a call continua (agora
 * como membro) e a lista de servidores traz o ícone normal.
 */
function becameMember(serverId: string): void {
  useGuestVisitsStore.getState().becameMember(serverId)
  void useServersStore.getState().load()
}

/** A visita (de quem tem conta) acabou: some do trilho, sai da call dela e avisa. */
function endVisit({ serverId, reason }: Of<'ended'>): void {
  if (reason === 'member') return becameMember(serverId)
  const visits = useGuestVisitsStore.getState()
  const visit = visits.visits.find((v) => v.server_id === serverId) ?? null
  visits.remove(serverId)
  const call = useCallSessionStore.getState()
  if (call.kind === 'channel' && call.serverId === serverId) void callController.leave()
  showToast(visitEndedMessage(visit?.server_name ?? null, reason))
}

const APPLY: { [K in GuestEventAction['kind']]: (action: Of<K>) => void } = {
  pass: ({ pass }) => {
    if (!withoutAccount()) return useGuestVisitsStore.getState().upsert(pass)
    const session = useGuestSessionStore.getState()
    if (session.pass?.server_id === pass.server_id) session.setPass(pass)
  },
  // Sem conta: a tela do visitante mostra o fim; com conta, o trilho.
  ended: (action) => (withoutAccount() ? useGuestSessionStore.getState().end(action.reason) : endVisit(action)),
  refused: ({ message }) => showToast(message, 'error'),
  member: ({ userId }) => {
    const roster = useGuestRosterStore.getState()
    roster.set(roster.ids.filter((id) => id !== userId))
  }
}

/** Eventos guest:* do WebSocket. */
export function handleGuestWsEvent(event: WsEvent): void {
  const action = guestEventAction(event)
  if (action) (APPLY[action.kind] as (a: GuestEventAction) => void)(action)
}
