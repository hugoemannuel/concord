// Filtro de membros do servidor por apelido, nome de exibição ou @username.

export interface FilterableMember {
  username?: string
  display_name?: string
  nickname?: string | null
}

/** Tira acentos e maiúsculas para comparar sem depender de grafia exata. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Normaliza o termo digitado (remove espaços das pontas e um "@" inicial). */
function normalizeQuery(query: string): string {
  return fold(query.trim().replace(/^@/, ''))
}

function matchesTerm(member: FilterableMember, term: string): boolean {
  return [member.nickname, member.display_name, member.username].some(
    (value) => value != null && fold(value).includes(term)
  )
}

/** Confere se o membro bate com o texto digitado no filtro. */
export function memberMatchesQuery(member: FilterableMember, query: string): boolean {
  const term = normalizeQuery(query)
  return !term || matchesTerm(member, term)
}

/** Filtra a lista mantendo a referência original quando não há termo ativo. */
export function filterMembers<T extends FilterableMember>(members: T[], query: string): T[] {
  const term = normalizeQuery(query)
  if (!term) return members
  return members.filter((member) => matchesTerm(member, term))
}
