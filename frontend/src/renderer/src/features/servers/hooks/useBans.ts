import { useCallback, useEffect, useState } from 'react'
import { listBans, type ServerBan } from '../api/servers'

export interface BansState {
  bans: ServerBan[] | null
  failed: boolean
  retry: () => void
  /** Tira da lista quem foi desbanido. */
  drop: (userId: string) => void
}

/** Quem está banido do servidor, com o "tentar de novo". */
export function useBans(serverId: string): BansState {
  const [bans, setBans] = useState<ServerBan[] | null>(null)
  const [failed, setFailed] = useState(false)
  /** Sobe a cada "tentar de novo". */
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    listBans(serverId)
      .then((list) => {
        if (cancelled) return
        setBans(list)
        setFailed(false)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [serverId, attempt])

  const retry = useCallback(() => {
    setFailed(false)
    setBans(null)
    setAttempt((n) => n + 1)
  }, [])
  const drop = useCallback((userId: string) => setBans((cur) => (cur ?? []).filter((b) => b.user_id !== userId)), [])
  return { bans, failed, retry, drop }
}
