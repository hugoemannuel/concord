import type { Friend } from '../../friends/api/friends'
import type { ServerMember } from '../../servers/api/members'

// Quem a folha "Convidar para a call" oferece (cópia adaptada do desktop). O servidor valida tudo de novo.

export type Invitable = Friend

/** Membros do servidor além dos amigos: sem quem convida e sem quem já é amigo (cada pessoa numa seção só). */
export function serverInvitees(members: ServerMember[], friendIds: string[], selfId: string | undefined): Invitable[] {
  const skip = new Set(friendIds)
  if (selfId) skip.add(selfId)
  return members
    .filter((m) => m.username && !m.is_bot && !skip.has(m.user_id))
    .map((m) => ({ id: m.user_id, username: m.username ?? '', display_name: m.nickname || m.display_name || '', avatar_url: m.avatar_url }))
}

/** Sem quem já está na call. */
export const notInCall = (people: Invitable[], inCall: ReadonlySet<string>): Invitable[] => people.filter((p) => !inCall.has(p.id))

/** Quem bate com a busca (nome ou @usuário). `realNames`: o nome de verdade de quem aparece pelo apelido que dei. */
export function matchPeople(people: Invitable[], term: string, realNames?: ReadonlyMap<string, string>): Invitable[] {
  const t = term.trim().toLowerCase()
  if (!t) return people
  return people.filter((p) => [p.display_name, p.username, realNames?.get(p.id) ?? ''].some((name) => name.toLowerCase().includes(t)))
}

/** "Selecionar todos" de uma seção: marca os que faltam ou, se já estão todos, desmarca. */
export function toggleAll(selected: string[], ids: string[]): string[] {
  const all = ids.length > 0 && ids.every((id) => selected.includes(id))
  if (all) return selected.filter((id) => !ids.includes(id))
  return [...selected, ...ids.filter((id) => !selected.includes(id))]
}

export const toggleOne = (selected: string[], id: string): string[] => (selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

/** Lotes de até `size` (o servidor aceita no máximo 20 convidados por requisição). */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
