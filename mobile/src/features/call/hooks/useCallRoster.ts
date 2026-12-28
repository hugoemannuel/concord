import { useServerProfiles } from '../../memberProfiles/hooks/useServerProfiles'
import { withServerLook } from '../../memberProfiles/lib/memberProfile'
import { useAuthStore } from '../../auth/store/authStore'
import type { CallUser } from '../lib/callTypes'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCallPeople } from './useCallPeople'

/** Quem aparece na tela da chamada: eu primeiro e depois os outros, com o nome e a foto que usam nesse servidor. */
export function useCallRoster(): CallUser[] {
  const others = useCallPeople()
  const me = useAuthStore((s) => s.user)
  const serverId = useCallSessionStore((s) => s.serverId)
  const profiles = useServerProfiles(serverId)
  const everyone: CallUser[] = me ? [{ id: me.id, username: me.username, display_name: me.display_name, avatar_url: me.avatar_url }, ...others] : others
  return everyone.map((p) => withServerLook(p, profiles[p.id]))
}
