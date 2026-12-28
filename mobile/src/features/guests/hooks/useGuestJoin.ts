import { useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { joinAsGuest } from '../api/guestInvites'
import { guestErrorMessage } from '../lib/guestErrors'
import { guestAsUser } from '../lib/guestSession'
import { useGuestSessionStore } from '../store/guestSessionStore'

export interface GuestJoin {
  joining: boolean
  error: string | null
  join: (displayName: string) => Promise<void>
}

/** Já sou visitante de outro link neste aparelho: sai daquela call antes (a conexão é de um visitante só). */
async function leaveOtherVisit(): Promise<void> {
  if (useAuthStore.getState().status !== 'guest') return
  await callController.leave()
  await useAuthStore.getState().signOut()
}

/** Entrar pelo link sem conta, com o nome digitado: vira a sessão de visitante deste aparelho. */
export function useGuestJoin(token: string): GuestJoin {
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const join = async (displayName: string): Promise<void> => {
    setJoining(true)
    setError(null)
    try {
      await leaveOtherVisit()
      const session = await joinAsGuest(token, displayName.trim())
      useAuthStore.getState().enterAsGuest(session.token, guestAsUser(session))
      useGuestSessionStore.getState().start(token, session.pass)
    } catch (err) {
      setError(guestErrorMessage(err, 'Não foi possível entrar na call.'))
    } finally {
      setJoining(false)
    }
  }

  return { joining, error, join }
}
