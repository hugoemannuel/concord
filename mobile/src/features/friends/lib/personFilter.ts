import type { Nicknames } from '../../personalNotes/lib/friendNames'

// Porte do desktop (frontend/src/renderer/src/features/friends/lib/personFilter.ts); aqui a busca também ignora acentos,
// como a das conversas.

export interface Nameable {
  id: string
  username: string
  display_name?: string
}

/** Texto para comparar nomes: sem acento nem maiúsculas. */
export const plainName = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

/** A pessoa bate com o texto da busca (usuário, nome de exibição ou o apelido que dei a ela)? */
export function matchesPerson(u: Omit<Nameable, 'id'>, text: string, nickname = ''): boolean {
  const q = plainName(text.trim())
  return !q || [u.username, u.display_name ?? '', nickname].some((name) => plainName(name).includes(q))
}

/** `nicknames`: os apelidos que dei a amigos (userId -> apelido). */
export const filterPeople = <T extends Nameable>(list: T[], text: string, nicknames: Nicknames = {}): T[] => list.filter((u) => matchesPerson(u, text, nicknames[u.id]))
