import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { has, Perm } from '../../servers/lib/permissions'
import { useServersStore } from '../../servers/store/serversStore'

/** Posso convidar visitantes para a call deste canal? Canal 18+ não aceita visitante (o servidor recusa o convite). */
export function useCanInviteGuests(serverId: string | null, channelId: string | null): boolean {
  const access = useServerSettingsAccess(serverId)
  const adult = useServersStore((s) => Boolean(serverId && s.channelsByServer[serverId]?.some((c) => c.id === channelId && c.age_restricted)))
  return Boolean(channelId) && !adult && has(access.channelPerms(channelId ?? ''), Perm.INVITE_GUESTS)
}
