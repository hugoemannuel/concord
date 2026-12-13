// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/hooks/useJoinStatus.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { fetchJoinStatus, type JoinStatus } from '../api/joinRequests'

/** O estado do meu pedido de entrada no servidor (null enquanto carrega ou se falhou). */
export function useJoinStatus(serverId: string): [JoinStatus | null, (s: JoinStatus) => void] {
  const [loaded, setLoaded] = useState<{ serverId: string; status: JoinStatus } | null>(null)
  useEffect(() => {
    let cancelled = false
    fetchJoinStatus(serverId)
      .then((status) => !cancelled && setLoaded({ serverId, status }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [serverId])
  const status = loaded && loaded.serverId === serverId ? loaded.status : null
  return [status, (next) => setLoaded({ serverId, status: next })]
}
