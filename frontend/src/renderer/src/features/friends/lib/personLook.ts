import type { PublicUser } from '../../auth/store/authStore'
import type { PendingRequest } from '../api/friends'

/** O que o user:update muda na linha de alguém nas listas (o @ vem vazio para quem não o vê). */
export type PersonLook = Pick<
  PublicUser,
  'username' | 'display_name' | 'avatar_url' | 'name_style' | 'status_text' | 'avatar_decoration_url'
>

export interface PeopleLists {
  friends: PublicUser[]
  pending: PendingRequest[]
  blocked: PublicUser[]
}

/** As três listas com a aparência nova de alguém; null = a pessoa não está em nenhuma. */
export function withPersonLook(
  { friends, pending, blocked }: PeopleLists,
  userId: string,
  { username, ...look }: PersonLook
): PeopleLists | null {
  const isPerson = (row: PublicUser | PendingRequest): boolean =>
    ('user_id' in row ? row.user_id : row.id) === userId
  if (![...friends, ...pending, ...blocked].some(isPerson)) return null
  const change = username ? { ...look, username } : look
  const apply = <T extends PublicUser | PendingRequest>(rows: T[]): T[] =>
    rows.map((row) => (isPerson(row) ? { ...row, ...change } : row))
  return { friends: apply(friends), pending: apply(pending), blocked: apply(blocked) }
}
