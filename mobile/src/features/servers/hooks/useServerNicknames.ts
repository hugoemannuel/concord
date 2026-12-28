import { useEffect, useMemo } from 'react'
import { nicknamesOf } from '../lib/serverNames'
import { useServerMembersStore } from '../store/serverMembersStore'

/** Os apelidos do servidor, por pessoa; carrega os membros se o app ainda não os tem. */
export function useServerNicknames(serverId: string | undefined): Record<string, string> {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const missing = Boolean(serverId) && !members
  useEffect(() => {
    if (serverId && missing) void useServerMembersStore.getState().load(serverId)
  }, [serverId, missing])
  return useMemo(() => nicknamesOf(members), [members])
}
