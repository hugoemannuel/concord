import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { joinServerByCode } from '../api/servers'
import { inviteErrorMessage } from '../lib/invitePreview'
import { useServerStore } from '../store/serverStore'

export interface InviteJoin {
  joining: boolean
  joinError: string | null
  /** Banido: tentar de novo não adianta, então some o "Aceitar". */
  banned: boolean
  accept: () => Promise<void>
}

/** Entrar pelo convite. */
export function useInviteJoin(code: string, onJoined: (serverId: string) => void): InviteJoin {
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [banned, setBanned] = useState(false)

  const onJoinFailed = (err: unknown): void => {
    setJoinError(inviteErrorMessage(err))
    const errorCode = (err as { code?: unknown }).code
    setBanned(errorCode === 'banned')
    setJoining(false)
  }

  return {
    joining,
    joinError,
    banned,
    accept: async () => {
      setJoining(true)
      setJoinError(null)
      try {
        const server = await joinServerByCode(code)
        await useServerStore.getState().fetchServers()
        showToast.success(`Você entrou em "${server.name}"!`)
        onJoined(server.id)
      } catch (err) {
        onJoinFailed(err)
      }
    }
  }
}
