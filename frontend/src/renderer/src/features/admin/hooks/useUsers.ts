import { fetchUser, searchUsers, type UserDetail, type UserRow } from '../api/admin'
import { useDebouncedValue } from './useDebouncedValue'
import { useLoad, type LoadState } from './useLoad'
import { usePagedList } from './usePagedList'

/** Espera ao digitar antes de buscar. */
export const SEARCH_DELAY_MS = 300

const fetchUserPage = async (
  q: string,
  page: number
): Promise<{ items: UserRow[]; hasMore: boolean }> => {
  const r = await searchUsers(q, page)
  return { items: r.users ?? [], hasMore: r.has_more }
}

/** Busca de contas por nome, @, e-mail ou id, 25 por página. */
export function useUserSearch(q: string): ReturnType<typeof usePagedList<UserRow>> {
  return usePagedList(fetchUserPage, useDebouncedValue(q.trim(), SEARCH_DELAY_MS))
}

/** O detalhe da conta aberta (null = nenhuma). */
export function useUserDetail(id: string | null): {
  state: LoadState<UserDetail>
  busy: boolean
  reload: () => void
} {
  return useLoad(fetchUser, id)
}
