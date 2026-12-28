import { useCallback, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerProfiles } from '../../memberProfiles/hooks/useServerProfiles'
import { useMemberLooks } from '../../servers/hooks/useMemberLooks'
import { roleIdsOf, useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServersStore } from '../../servers/store/serversStore'
import { nicknamesOf } from '../../servers/lib/serverNames'
import type { Message } from '../api/messages'
import type { MessageTextInfo } from '../components/markdown/messageTextContext'
import type { MentionDirectory } from '../lib/mentionDirectory'
import { messageMentionsMe } from '../lib/mentions'
import { useTextLinks } from './useTextLinks'

/** Monta o MessageTextContext: o diretório da sala e o "mencionou você" do desktop (@nick, resposta, @all, cargo). */
export function useMessageTextInfo(directory: MentionDirectory, serverId: string | undefined): MessageTextInfo {
  const me = useAuthStore(useShallow((s) => (s.user ? { id: s.user.id, username: s.user.username } : null)))
  const myRoleIds = useMyRolesStore(useShallow((s) => roleIdsOf(s, me?.id, serverId)))
  const mentionsMe = useCallback((message: Message) => messageMentionsMe(message, me, myRoleIds), [me, myRoleIds])
  const looks = useMemberLooks(serverId)
  const profiles = useServerProfiles(serverId)
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const nicknames = useMemo(() => nicknamesOf(members), [members])
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.name)
  const links = useTextLinks(serverId)
  const { labels, roleColors } = directory
  return useMemo(
    () => ({ labels, roleColors, looks, profiles, mentionsMe, nicknames, serverId, serverName, ...links }),
    [labels, roleColors, looks, profiles, mentionsMe, nicknames, serverId, serverName, links]
  )
}
