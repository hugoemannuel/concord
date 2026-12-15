import { useEffect } from 'react'
import { useServerReportsStore } from '../store/serverReportsStore'

/** Quantas denúncias abertas existem no servidor (carrega ao abrir configurações, se administrador). */
export function useServerReportsCount(serverId: string | undefined, canManage: boolean): number {
  const count = useServerReportsStore((s) => (serverId ? (s.openCount[serverId] ?? 0) : 0))
  useEffect(() => {
    if (serverId && canManage) void useServerReportsStore.getState().loadCount(serverId).catch(() => {})
  }, [serverId, canManage])
  return count
}
