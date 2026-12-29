// Cópia do desktop (frontend/src/renderer/src/features/admin/hooks/useUsers.ts): mantenha os dois iguais.
import { fetchUser, searchUsers, type UserDetail, type UserRow } from '../api/admin'
import { useSettled } from '../../bots/hooks/useSettled'
import { useLoad, type LoadState } from '../../team/hooks/useLoad'
import { usePagedList } from '../../team/hooks/usePagedList'

const fetchUserPage = async (
  q: string,
  page: number
): Promise<{ items: UserRow[]; hasMore: boolean }> => {
  const r = await searchUsers(q, page)
  return { items: r.users ?? [], hasMore: r.has_more }
}

/** Busca de contas por nome, @, e-mail ou id, 25 por página. */
export function useUserSearch(q: string): ReturnType<typeof usePagedList<UserRow>> {
  return usePagedList(fetchUserPage, useSettled(q.trim()))
}

/** O detalhe da conta aberta (null = nenhuma). */
export function useUserDetail(id: string | null): {
  state: LoadState<UserDetail>
  busy: boolean
  reload: () => void
} {
  return useLoad(fetchUser, id)
}
