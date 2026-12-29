import { useEffect, useMemo } from 'react'
import { nicknamesOf } from '../lib/serverNames'
import { useServerMembersStore } from '../store/serverMembersStore'

/** Os apelidos do servidor, por pessoa, dos membros que o app já tem (vazio enquanto não chegam). */
export function useKnownNicknames(serverId: string | undefined): Record<string, string> {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined))
  return useMemo(() => nicknamesOf(members), [members])
}

/** Os mesmos, fora do chat (que já carrega os membros): busca a lista se o app ainda não a tem. */
export function useServerNicknames(serverId: string | undefined): Record<string, string> {
  const missing = useServerMembersStore((s) => serverId !== undefined && !s.byServer[serverId])
  useEffect(() => {
    if (serverId && missing) void useServerMembersStore.getState().load(serverId)
  }, [serverId, missing])
  return useKnownNicknames(serverId)
}
