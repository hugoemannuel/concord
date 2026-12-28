import { fetchServer, searchServers, type ServerDetail, type ServerRow } from '../api/admin'
import { SEARCH_DELAY_MS } from '../lib/query'
import { useDebouncedValue } from './useDebouncedValue'
import { useLoad, type LoadState } from './useLoad'
import { usePagedList } from './usePagedList'

const fetchServerPage = async (
  q: string,
  page: number
): Promise<{ items: ServerRow[]; hasMore: boolean }> => {
  const r = await searchServers(q, page)
  return { items: r.servers ?? [], hasMore: r.has_more }
}

/** Busca de servidores por nome, dono ou id, 25 por página. */
export function useServerSearch(q: string): ReturnType<typeof usePagedList<ServerRow>> {
  return usePagedList(fetchServerPage, useDebouncedValue(q.trim(), SEARCH_DELAY_MS))
}

/** O detalhe do servidor aberto (null = nenhum). */
export function useServerDetail(id: string | null): {
  state: LoadState<ServerDetail>
  busy: boolean
  reload: () => void
} {
  return useLoad(fetchServer, id)
}
