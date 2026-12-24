// Cópia do desktop (frontend/src/renderer/src/features/serverstats/hooks/useServerStats.ts): mantenha os dois iguais.
import { useCallback, useEffect, useState } from 'react'
import { fetchServerStats, type ServerStats } from '../api/serverStats'

export type ServerStatsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; stats: ServerStats }

/** As estatísticas dos últimos `days` dias; a resposta de um pedido antigo é descartada. */
export function useServerStats(
  serverId: string | undefined,
  days: number
): { state: ServerStatsState; reload: () => void } {
  const [state, setState] = useState<ServerStatsState>({ status: 'loading' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!serverId) return
    let cancelled = false
    setState({ status: 'loading' })
    fetchServerStats(serverId, days)
      .then((stats) => !cancelled && setState({ status: 'ready', stats }))
      .catch(() => !cancelled && setState({ status: 'error' }))
    return () => {
      cancelled = true
    }
  }, [serverId, days, version])
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { state, reload }
}
