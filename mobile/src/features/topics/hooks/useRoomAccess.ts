import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import type { Channel } from '../../servers/api/channels'
import { useRulesPending } from '../../boasvindas/store/boasVindasStore'
import { channelPermsOf } from '../../servers/lib/channelAccess'
import { roleIdsOf, useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { Topic } from '../api/topics'
import { useTopicsStore } from '../store/topicsStore'

/** Avisos que mudam a lista de cargos: permissões, cor, ícone, nome ou ordem. */
const ROLE_EVENTS = new Set(['server:permissions:invalidate', 'role:create', 'role:update', 'role:delete', 'role:reorder'])

/** O canal de uma sala e, quando ela é um tópico, o tópico: num tópico, o canal é o pai (é dele que vêm as regras). */
export function useRoomChannel(serverId: string | undefined, roomId: string | undefined): { channel: Channel | undefined; topic: Topic | undefined } {
  const topic = useTopicsStore((s) => (roomId ? s.byId[roomId] : undefined))
  const channelId = topic?.parent_id ?? roomId
  const channel = useServersStore((s) => (serverId ? s.channelsByServer[serverId]?.find((c) => c.id === channelId) : undefined))
  return { channel, topic }
}

/** A sala de quem vêm os ajustes: num tópico, a do canal pai; nas outras, ela mesma. */
export function useParentRoom(room: string): string {
  const parentId = useTopicsStore((s) => (room.startsWith('channel:') ? s.byId[room.slice('channel:'.length)]?.parent_id : undefined))
  return parentId ? `channel:${parentId}` : room
}

export interface RoomAccess {
  channel: Channel | undefined
  topic: Topic | undefined
  /** As minhas permissões no canal (no pai, se for tópico); null enquanto os cargos ou o canal não chegaram. */
  perms: number | null
}

/**
 * As minhas permissões na sala, pelos cargos do servidor (carregados ao abrir e de novo quando o servidor avisa que
 * algum cargo mudou). O mesmo cálculo do servidor, que é quem decide de verdade.
 */
export function useRoomAccess(serverId: string | undefined, roomId: string | undefined): RoomAccess {
  const meId = useAuthStore((s) => s.user?.id)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const myRoleIds = useMyRolesStore((s) => roleIdsOf(s, meId, serverId))
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const rulesPending = useRulesPending(serverId)
  const { channel, topic } = useRoomChannel(serverId, roomId)

  useEffect(() => {
    if (!serverId || !roomId) return
    void useServerRolesStore.getState().load(serverId)
    return onWsEvent((event) => {
      const changed = (event.payload as { server_id?: string } | null)?.server_id
      if (ROLE_EVENTS.has(event.type) && changed === serverId) void useServerRolesStore.getState().load(serverId)
    })
  }, [serverId, roomId])

  return { channel, topic, perms: roles && channel ? channelPermsOf({ ownerId, meId, myRoleIds, roles, channel, rulesPending }) : null }
}
