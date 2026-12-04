import { useEffect, useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { serverAccess, type ServerAccess } from '../lib/serverAccess'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useServersStore } from '../store/serversStore'

const NONE: never[] = []

/**
 * O que a pessoa pode no servidor (o mesmo cálculo do desktop e do backend), para as configurações do
 * servidor: carrega membros e cargos ao abrir. Só mostra ou esconde: quem decide é o servidor.
 */
export function useServerSettingsAccess(serverId: string): ServerAccess {
  const meId = useAuthStore((s) => s.user?.id)
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NONE)
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NONE)
  const roles = useServerRolesStore((s) => s.byServer[serverId] ?? NONE)
  useEffect(() => {
    void useServerMembersStore.getState().load(serverId)
    void useServerRolesStore.getState().load(serverId)
  }, [serverId])
  return useMemo(() => serverAccess({ ownerId, meId, members, roles, channels: channels.map((c) => ({ id: c.id, type: c.type, overwrites: c.overwrites ?? undefined })) }), [ownerId, meId, members, roles, channels])
}
