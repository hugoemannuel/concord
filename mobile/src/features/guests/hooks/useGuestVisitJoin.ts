import { useState } from 'react'
import { joinWithAccount } from '../api/guestInvites'
import { enterGuestCall } from '../lib/enterGuestCall'
import { alreadyMemberServer, guestErrorMessage } from '../lib/guestErrors'
import { useGuestVisitsStore } from '../store/guestVisitsStore'

/** Para onde ir depois de confirmar: a tela da visita ou o servidor de que já sou membro. */
export interface VisitDestination {
  kind: 'visit' | 'server'
  serverId: string
}

/** Quem tem conta confirmou o link: vira uma visita (item no trilho) e entra na call. Já é membro: vai para o servidor. */
export async function joinVisit(token: string): Promise<VisitDestination> {
  try {
    const { pass } = await joinWithAccount(token)
    useGuestVisitsStore.getState().upsert(pass)
    void enterGuestCall(pass)
    return { kind: 'visit', serverId: pass.server_id }
  } catch (err) {
    const serverId = alreadyMemberServer(err)
    if (serverId) return { kind: 'server', serverId }
    throw new Error(guestErrorMessage(err, 'Não foi possível entrar na call.'))
  }
}

export interface GuestVisitJoin {
  joining: boolean
  error: string | null
  join: () => Promise<void>
}

/** O botão "Entrar na call" da confirmação. */
export function useGuestVisitJoin(token: string, onJoined: (to: VisitDestination) => void): GuestVisitJoin {
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const join = async (): Promise<void> => {
    setJoining(true)
    setError(null)
    try {
      onJoined(await joinVisit(token))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setJoining(false)
    }
  }

  return { joining, error, join }
}
