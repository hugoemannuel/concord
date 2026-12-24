import { useMemo } from 'react'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { PickSources } from '../lib/optionPicker'
import { channelItems, memberItems, peopleItems, roleItems } from '../lib/optionSources'

const NOBODY: never[] = []

/** Pessoas, canais e cargos que um comando pode receber nesta sala; em DM, só as pessoas dela. */
export function useOptionItems(room: string, serverId: string | undefined): PickSources {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NOBODY)
  const channels = useServersStore((s) => (serverId ? s.channelsByServer[serverId] : undefined) ?? NOBODY)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NOBODY)
  const people = useConversationsStore((s) => s.conversations.find((c) => `conversation:${c.id}` === room)?.members ?? NOBODY)
  return useMemo(
    () => ({
      user: serverId ? memberItems(members) : peopleItems(people),
      channel: channelItems(channels),
      role: roleItems(roles)
    }),
    [serverId, members, people, channels, roles]
  )
}
