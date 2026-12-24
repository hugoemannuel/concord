import { useMemo } from 'react'
import type { ServerMember } from '../../servers/api/members'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { profilesFromMembers, type MemberProfile } from '../lib/memberProfile'

const NONE: ServerMember[] = []

/** Os perfis próprios de um servidor, por pessoa (fora de servidor: vazio). */
export function useServerProfiles(serverId: string | null | undefined): Record<string, MemberProfile> {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  return useMemo(() => profilesFromMembers(members), [members])
}
