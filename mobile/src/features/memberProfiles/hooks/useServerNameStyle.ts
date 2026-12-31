import type { NameStyle } from '../../profile/lib/nameStyle'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import type { NameStyleSource } from '../lib/serverNameStyle'

interface Person {
  id: string
  name_style?: Partial<NameStyle> | null
}

/** O estilo do nome de alguém na voz de um servidor: o escolhido para lá (dos membros que o app já tem) ou o da pessoa. */
export function useServerNameStyle(serverId: string | null | undefined, person: Person): NameStyleSource {
  const own = useServerMembersStore((s) => (serverId ? s.byServer[serverId]?.find((m) => m.user_id === person.id)?.member_profile?.name_style : undefined))
  return own ? { nameStyle: own } : { userId: person.id, nameStyle: person.name_style }
}
