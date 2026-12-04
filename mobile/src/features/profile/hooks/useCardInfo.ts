import { useEffect } from 'react'
import { useLevelStore } from '../../levels/store/levelStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { cardInfo, type CardInfo } from '../lib/cardInfo'

/** Os dados da caixa do cartão: nível (levelStore) e, aberto de um servidor, cargos e "neste servidor". */
export function useCardInfo(userId: string, serverId: string | undefined, createdAt: string | undefined): CardInfo {
  const level = useLevelStore((s) => s.levels[userId])
  const member = useServerMembersStore((s) => (serverId ? s.byServer[serverId]?.find((m) => m.user_id === userId) : undefined))
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  useEffect(() => {
    useLevelStore.getState().ensureLevels([userId])
    if (!serverId) return
    if (!useServerMembersStore.getState().byServer[serverId]) void useServerMembersStore.getState().load(serverId).catch(() => undefined)
    if (!useServerRolesStore.getState().byServer[serverId]) void useServerRolesStore.getState().load(serverId).catch(() => undefined)
  }, [userId, serverId])
  return cardInfo({ level, createdAt, member, serverRoles: roles, ownerId, userId })
}
