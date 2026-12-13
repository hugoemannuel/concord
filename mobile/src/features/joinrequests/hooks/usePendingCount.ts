// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/hooks/usePendingCount.ts): mantenha os dois iguais.
import { useEffect } from 'react'
import { useJoinRequestsStore } from '../store/joinRequestsStore'

/** Quantos pedidos de entrada esperam resposta (carrega ao abrir as configurações, se pode responder). */
export function usePendingCount(serverId: string | undefined, canManage: boolean): number {
  const count = useJoinRequestsStore((s) => (serverId ? (s.pending[serverId]?.length ?? 0) : 0))
  useEffect(() => {
    if (serverId && canManage) useJoinRequestsStore.getState().load(serverId).catch(() => {})
  }, [serverId, canManage])
  return count
}
