import type { Message } from '../api/messages'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendStore } from '../../friends/store/friendStore'
import { useUserLook } from '../../profile/store/profileStore'
import { profileCardHandler } from '../../profile/store/profileCardStore'
import { userMenuHandler } from '../../profile/store/userMenuStore'
import { useServerMemberIconRole, useServerMemberPaint, useServerNickname } from '../../servers/hooks/useServerNames'
import { serverDisplayName } from '../../servers/lib/serverNames'
import type { RoleIconView } from '../../servers/lib/memberLook'
import type { RolePaint } from '../../servers/lib/rolePaint'
import { authorFallbackName } from '../lib/messageItem'

export interface MessageAuthorView {
  me: ReturnType<typeof useAuthStore.getState>['user']
  isMine: boolean
  avatarUrl: string | null
  nickname?: string
  name: string
  paint?: RolePaint
  iconRole?: RoleIconView
  blocked: boolean
  /** Webhook não tem perfil nem menu de pessoa. */
  openProfile: ((e: React.MouseEvent<HTMLElement>) => void) | undefined
  onMenu: ((e: React.MouseEvent) => void) | undefined
}

/** Autor da mensagem: nome (apelido no servidor), cor, avatar e os atalhos de perfil. */
export function useMessageAuthor(message: Message, serverId: string | undefined): MessageAuthorView {
  const me = useAuthStore((s) => s.user)
  const isMine = message.author_id === me?.id
  // O webhook pode trocar nome e foto a cada mensagem: valem os dela, não os do perfil.
  const personId = message.webhook_id ? undefined : message.author_id
  const look = useUserLook(personId, {
    name: authorFallbackName(message, me),
    avatarUrl: message.author?.avatar_url
  })
  const nickname = useServerNickname(serverId, personId)
  const name = serverDisplayName({ nickname }, { display_name: look.name })
  const paint = useServerMemberPaint(serverId, personId)
  const iconRole = useServerMemberIconRole(serverId, personId)
  const blocked = useFriendStore(
    (s) => !isMine && s.blocked.some((u) => u.id === message.author_id)
  )
  const username = message.author?.username
  return {
    me,
    isMine,
    avatarUrl: look.avatarUrl,
    nickname,
    name,
    paint,
    iconRole,
    blocked,
    openProfile: personId ? profileCardHandler(personId, name, username, 'right') : undefined,
    onMenu: personId ? userMenuHandler(personId, name, me?.id, username) : undefined
  }
}
