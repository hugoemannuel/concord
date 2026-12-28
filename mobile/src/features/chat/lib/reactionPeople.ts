import { serverDisplayName } from '../../servers/lib/serverNames'

// Quem reagiu: as reações trazem só os ids, então o nome e a foto saem das listas que o app já tem (cópia adaptada
// do desktop, features/chat/lib/reactionPeople).

export interface PersonFields {
  username?: string | null
  display_name?: string | null
  avatar_url?: string | null
}

export interface ReactionPerson {
  id: string
  name: string
  avatarUrl: string | null
}

export interface ReactionPeopleSources {
  /** Da fonte mais nova para a mais velha: perfil visto, membro do servidor, eu, amigo, conversa. */
  lists: Record<string, PersonFields>[]
  /** Apelidos do servidor aberto (ou os que dei a amigos, em DM e grupo). */
  nicknames?: Record<string, string>
}

const filled = (value: string | null | undefined): string | undefined => value?.trim() || undefined

/** As pessoas, na ordem em que reagiram. `missing`: quem nenhuma lista conhece (vale buscar o perfil). */
export function resolveReactionPeople(userIds: string[], { lists, nicknames = {} }: ReactionPeopleSources): { people: ReactionPerson[]; missing: string[] } {
  const missing: string[] = []
  const people = [...new Set(userIds)].map((id) => {
    const known = lists.map((list) => list[id]).filter((p): p is PersonFields => Boolean(p))
    if (known.length === 0) missing.push(id)
    const first = (field: 'display_name' | 'username'): string | undefined => known.map((p) => filled(p[field])).find(Boolean)
    return {
      id,
      name: serverDisplayName({ nickname: nicknames[id] }, { display_name: first('display_name'), username: first('username') }),
      // Quem tirou a foto fica sem foto: vale a fonte mais nova, não a primeira que tiver uma.
      avatarUrl: known[0]?.avatar_url ?? null
    }
  })
  return { people, missing }
}
