// Cópia do desktop (frontend/src/renderer/src/features/conduta/hooks/useRequestHistory.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { fetchRequestHistory, type ConductHistoryEntry } from '../api/conduta'

export type HistoryState =
  | { status: 'loading' }
  | { status: 'ready'; entries: ConductHistoryEntry[] }
  | { status: 'failed' }

/** O histórico de quem fez o pedido de entrada (só enquanto o pedido está pendente). */
export function useRequestHistory(serverId: string, requestId: string): HistoryState {
  const [state, setState] = useState<HistoryState>({ status: 'loading' })
  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    fetchRequestHistory(serverId, requestId)
      .then((entries) => !cancelled && setState({ status: 'ready', entries }))
      .catch(() => !cancelled && setState({ status: 'failed' }))
    return () => {
      cancelled = true
    }
  }, [serverId, requestId])
  return state
}
