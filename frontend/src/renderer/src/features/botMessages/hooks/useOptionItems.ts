import { useMemo } from 'react'
import { useChatStore } from '../../chat/store/chatStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { PickerKind, PickItem } from '../lib/commandForm'
import { channelItems, memberItems, peopleItems, roleItems } from '../lib/optionSources'

type Sources = Record<Exclude<PickerKind, 'choice'>, PickItem[]>

const NOBODY: never[] = []

/** Pessoas, canais e cargos que um comando pode receber nesta sala; em DM, só as pessoas dela. */
export function useOptionItems(room: string, serverId: string | undefined): Sources {
  const members = useServerStore((s) => (serverId ? s.currentMembers : NOBODY))
  const channels = useServerStore((s) => (serverId ? s.channels : NOBODY))
  const roles = useServerStore((s) => (serverId ? s.roles : NOBODY))
  const people = useChatStore(
    (s) => s.conversations.find((c) => `conversation:${c.id}` === room)?.members ?? NOBODY
  )
  return useMemo(
    () => ({
      user: serverId ? memberItems(members) : peopleItems(people),
      channel: channelItems(channels),
      role: roleItems(roles)
    }),
    [serverId, members, people, channels, roles]
  )
}
