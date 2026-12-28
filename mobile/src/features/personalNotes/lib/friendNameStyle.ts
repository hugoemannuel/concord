import type { NameStyleSource } from '../../memberProfiles/lib/serverNameStyle'
import type { NameStyle } from '../../profile/lib/nameStyle'
import type { Nicknames } from './friendNames'

/** O estilo do nome de alguém fora de servidor: com o apelido que dei no lugar, sem estilo. */
export function peerNameStyle(person: { id: string; name_style?: Partial<NameStyle> | null } | null | undefined, nicknames: Nicknames | undefined): NameStyleSource {
  if (!person) return {}
  return nicknames?.[person.id] ? { nameStyle: null } : { userId: person.id, nameStyle: person.name_style }
}
