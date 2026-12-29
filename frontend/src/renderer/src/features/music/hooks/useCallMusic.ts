import { useEffect } from 'react'
import { useCallStore } from '../../call/store/callStore'
import { useMusicStore } from '../store/musicStore'

/**
 * Enquanto estou numa call de servidor, sei o que o Maestro toca, em qualquer
 * tela do app: a música do player oficial não pode parar porque abri outro canal.
 */
export function useCallMusic(): void {
  const callId = useCallStore((s) => (s.status === 'active' ? s.callId : null))
  const serverId = useCallStore((s) => s.serverId)
  const loadState = useMusicStore((s) => s.loadState)
  const clearState = useMusicStore((s) => s.clearState)

  useEffect(() => {
    if (!callId || !serverId) return
    void loadState(serverId).catch(() => {})
    return () => clearState()
  }, [callId, serverId, loadState, clearState])
}
