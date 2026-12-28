import { useCallback, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerProfiles } from '../../memberProfiles/hooks/useServerProfiles'
import { useMemberLooks } from '../../servers/hooks/useMemberLooks'
import { roleIdsOf, useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerInk } from '../../serverprofile/hooks/useServerLook'
import type { Message } from '../api/messages'
import type { MessageTextInfo } from '../components/markdown/messageTextContext'
import type { MentionDirectory } from '../lib/mentionDirectory'
import { messageMentionsMe } from '../lib/mentions'

/** Monta o MessageTextContext: o diretório da sala e o "mencionou você" do desktop (@nick, resposta, @all, cargo). */
export function useMessageTextInfo(directory: MentionDirectory, serverId: string | undefined): MessageTextInfo {
  const me = useAuthStore(useShallow((s) => (s.user ? { id: s.user.id, username: s.user.username } : null)))
  const myRoleIds = useMyRolesStore(useShallow((s) => roleIdsOf(s, me?.id, serverId)))
  const mentionsMe = useCallback((message: Message) => messageMentionsMe(message, me, myRoleIds), [me, myRoleIds])
  const looks = useMemberLooks(serverId)
  const profiles = useServerProfiles(serverId)
  const ink = useServerInk(serverId)
  return useMemo(() => ({ labels: directory.labels, roleColors: directory.roleColors, looks, profiles, mentionsMe, ink }), [directory.labels, directory.roleColors, looks, profiles, mentionsMe, ink])
}
