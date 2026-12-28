// O apelido que dei a um amigo (só eu vejo), adaptado do desktop
// (frontend/.../features/personalNotes/lib/friendNames.ts). Vale em amigos, DMs,
// grupos e na chamada direta; dentro de um servidor, não.

export type Nicknames = Record<string, string>

interface NameSource {
  id: string
  username?: string
  display_name?: string | null
}

/** Nome de alguém fora de servidor: o apelido que dei, o nome de exibição ou o @. */
export function friendName(person: NameSource, nicknames: Nicknames | undefined, fallback = 'Usuário'): string {
  return nicknames?.[person.id] || person.display_name || person.username || fallback
}

/** A lista com o apelido no lugar do nome, sem o estilo dele (quem não tem continua o mesmo objeto). */
export function withFriendNicknames<T extends { id: string; display_name: string }>(people: T[], nicknames: Nicknames): T[] {
  return people.map((p) => (nicknames[p.id] ? { ...p, display_name: nicknames[p.id], name_style: null } : p))
}

/** Tudo por que dá para achar a pessoa numa busca: apelido, nome de exibição e @. */
export function searchableName(person: NameSource, nicknames: Nicknames | undefined): string {
  return [nicknames?.[person.id], person.display_name, person.username].filter(Boolean).join(' ')
}

/** Entrou ou saiu amigo (a ordem e o perfil não contam)? */
export function friendsChanged(before: { id: string }[], after: { id: string }[]): boolean {
  if (before === after) return false
  const ids = new Set(before.map((f) => f.id))
  return before.length !== after.length || after.some((f) => !ids.has(f.id))
}

/** Lista da API em mapa; sem mudança, o mesmo mapa (não redesenha à toa). */
export function nicknamesFrom(current: Nicknames, list: { user_id: string; nickname: string }[]): Nicknames {
  const next: Nicknames = {}
  for (const n of list) if (n.user_id && n.nickname) next[n.user_id] = n.nickname
  const ids = Object.keys(next)
  const same = ids.length === Object.keys(current).length && ids.every((id) => current[id] === next[id])
  return same ? current : next
}
