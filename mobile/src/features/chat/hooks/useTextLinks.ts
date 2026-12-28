import { useCallback, useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useOpenProfile } from '../../profile/hooks/useOpenProfile'
import type { Channel } from '../../servers/api/channels'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useOpenRoom } from '../../topics/hooks/useOpenRoom'
import { searchUsers } from '../api/userSearch'
import type { LinkedChannel } from '../lib/channelLinks'
import { mentionedUserId, type MentionSources } from '../lib/mentionUser'
import { useConversationsStore } from '../store/conversationsStore'

/** Lido só no toque: nenhuma linha do chat redesenha por causa destas listas. */
function mentionSources(serverId: string | undefined): MentionSources {
  return {
    members: serverId ? useServerMembersStore.getState().byServer[serverId] : undefined,
    me: useAuthStore.getState().user,
    people: [...useConversationsStore.getState().conversations.flatMap((c) => c.members ?? []), ...useFriendsStore.getState().friends]
  }
}

/** A pessoa do @nick: das listas do app ou, se ninguém a conhece ainda, do servidor. */
export async function findMentionedUser(username: string, serverId: string | undefined): Promise<string | null> {
  const known = mentionedUserId(username, mentionSources(serverId))
  if (known) return known
  const found = await searchUsers(username).catch(() => [])
  return mentionedUserId(username, { people: found })
}

/** Voz fica de fora: abrir um canal de voz é entrar nele. */
const linkable = (c: Channel): boolean => c.type !== 'voice'

/** O que o texto da mensagem abre: o perfil de quem foi mencionado e os canais do servidor. */
export function useTextLinks(serverId: string | undefined) {
  const openProfile = useOpenProfile(serverId)
  const { openChannel: openRoom } = useOpenRoom()
  const all = useServersStore((s) => (serverId ? s.channelsByServer[serverId] : undefined))
  const channels = useMemo(() => all?.filter(linkable).map(({ id, name }) => ({ id, name })), [all])
  const openMention = useCallback(
    (username: string) => {
      void findMentionedUser(username, serverId).then((id) => {
        if (id) openProfile(id)
      })
    },
    [openProfile, serverId]
  )
  const openChannel = useCallback((channel: LinkedChannel) => openRoom(serverId ?? '', channel.id, channel.name), [openRoom, serverId])
  return useMemo(() => ({ channels, openMention, openChannel }), [channels, openMention, openChannel])
}
