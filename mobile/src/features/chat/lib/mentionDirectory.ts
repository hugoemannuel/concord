import type { ServerMember } from '../../servers/api/members'
import type { Role } from '../../servers/lib/permissions'
import { roleColorCss } from '../../servers/lib/permissions'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import { mentionLabels, type MentionLabels, type UserSuggestionInput } from './mentions'
import type { MentionableRole } from './roleMentions'

/** Quem dá para mencionar na sala: as sugestões do "@", o nome de cada chip e os cargos (só em canal). */
export interface MentionDirectory {
  people: UserSuggestionInput[]
  labels: MentionLabels
  roles: MentionableRole[]
  roleColors: Record<string, string | undefined>
}

interface Person {
  id: string
  username: string
  display_name: string
}

type Source = { members: ServerMember[]; roles: Role[] } | { people: Person[]; nicknames?: Nicknames }

const toMentionable = (r: Role): MentionableRole => ({
  id: r.id,
  name: r.name ?? '',
  color: r.color ?? null,
  position: r.position,
  mentionable: r.mentionable,
  is_default: r.is_default,
  is_system: r.is_system
})

/** Canal: os membros do servidor (com apelido) e os cargos. DM e grupo: os participantes (com o apelido que dei a amigos). */
export function mentionDirectory(source: Source): MentionDirectory {
  const people: UserSuggestionInput[] =
    'people' in source
      ? source.people.map((p) => ({ username: p.username, display_name: p.display_name, nickname: source.nicknames?.[p.id] }))
      : source.members
          .filter((m): m is ServerMember & { username: string } => Boolean(m.username))
          .map((m) => ({ username: m.username, display_name: m.display_name ?? m.username, nickname: m.nickname ?? undefined }))
  const roles = 'roles' in source ? source.roles.map(toMentionable) : []
  const roleColors = Object.fromEntries(roles.map((r) => [r.id, roleColorCss(r.color)]))
  return { people, labels: mentionLabels(people), roles, roleColors }
}
