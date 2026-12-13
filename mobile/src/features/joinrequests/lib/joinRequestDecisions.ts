// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/lib/joinRequestDecisions.ts), com o aviso do app.
import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import type { PendingJoinRequest } from '../api/joinRequests'
import { useJoinRequestsStore } from '../store/joinRequestsStore'

export const requesterName = (r: PendingJoinRequest): string => r.display_name || r.username

function decisionError(err: unknown, name: string): string {
  const code = err instanceof ApiError ? err.code : undefined
  if (code === 'banned') return `${name} está banido(a) deste servidor; o pedido foi recusado.`
  if (code === 'not_pending') return 'Este pedido já foi resolvido.'
  return 'Não foi possível responder o pedido.'
}

async function decide(action: () => Promise<void>, done: string, name: string): Promise<void> {
  try {
    await action()
    showToast(done)
  } catch (err) {
    showToast(decisionError(err, name), 'error')
  }
}

/** Aceita o pedido: a pessoa entra no servidor. */
export function acceptRequest(serverId: string, r: PendingJoinRequest): Promise<void> {
  const name = requesterName(r)
  return decide(() => useJoinRequestsStore.getState().approve(serverId, r.id), `${name} entrou no servidor.`, name)
}

/** Recusa o pedido (a pessoa pode pedir de novo em 24 h). */
export function refuseRequest(serverId: string, r: PendingJoinRequest): Promise<void> {
  const name = requesterName(r)
  return decide(() => useJoinRequestsStore.getState().decline(serverId, r.id), `Pedido de ${name} recusado.`, name)
}
