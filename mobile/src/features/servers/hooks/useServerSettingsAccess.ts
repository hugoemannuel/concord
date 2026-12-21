import { useEffect, useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useRulesPending } from '../../boasvindas/store/boasVindasStore'
import { serverAccess, type ServerAccess } from '../lib/serverAccess'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useServersStore } from '../store/serversStore'

const NONE: never[] = []

/**
 * O que a pessoa pode no servidor (o mesmo cálculo do desktop e do backend), para as configurações do
 * servidor: carrega membros e cargos ao abrir. Só mostra ou esconde: quem decide é o servidor.
 */
export function useServerSettingsAccess(serverId: string | null): ServerAccess {
  const meId = useAuthStore((s) => s.user?.id)
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const channels = useServersStore((s) => (serverId ? s.channelsByServer[serverId] : undefined) ?? NONE)
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const rulesPending = useRulesPending(serverId ?? undefined)
  useEffect(() => {
    if (!serverId) return
    void useServerMembersStore.getState().load(serverId)
    void useServerRolesStore.getState().load(serverId)
  }, [serverId])
  return useMemo(() => serverAccess({ ownerId, meId, members, roles, channels: channels.map((c) => ({ id: c.id, type: c.type, overwrites: c.overwrites ?? undefined })), rulesPending }), [ownerId, meId, members, roles, channels, rulesPending])
}
