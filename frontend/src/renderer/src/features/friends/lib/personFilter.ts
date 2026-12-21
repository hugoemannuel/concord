import type { Nicknames } from '../../personalNotes/lib/friendNames'

export interface Nameable {
  username: string
  display_name?: string
}

/** A pessoa bate com o texto da busca (usuário, nome de exibição ou o apelido que dei a ela)? */
export function matchesPerson(u: Nameable, text: string, nickname = ''): boolean {
  const q = text.trim().toLowerCase()
  if (!q) return true
  return [u.username, u.display_name ?? '', nickname].some((name) => name.toLowerCase().includes(q))
}

/** `nicknames`: os apelidos que dei a amigos (userId -> apelido). */
export function filterPeople<T extends Nameable & { id?: string }>(
  list: T[],
  text: string,
  nicknames: Nicknames = {}
): T[] {
  return list.filter((u) => matchesPerson(u, text, u.id && nicknames[u.id]))
}
