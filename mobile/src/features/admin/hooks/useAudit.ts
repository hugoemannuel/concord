// Cópia do desktop (frontend/src/renderer/src/features/admin/hooks/useAudit.ts): mantenha os dois iguais.
import { fetchAudit, fetchAuditFilters, type AuditEntry, type AuditFilters } from '../api/admin'
import { auditKey, auditPageQuery } from '../lib/query'
import { useLoad, type LoadState } from '../../team/hooks/useLoad'
import { usePagedList } from '../../team/hooks/usePagedList'

const fetchAuditPage = async (
  key: string,
  page: number,
  loaded: AuditEntry[]
): Promise<{ items: AuditEntry[]; hasMore: boolean }> => {
  const r = await fetchAudit(auditPageQuery(key, page, loaded))
  return { items: r.entries ?? [], hasMore: r.has_more }
}

/** A auditoria do painel com os filtros ("" = todos), 50 por vez. */
export function useAuditList(
  actor: string,
  action: string
): ReturnType<typeof usePagedList<AuditEntry>> {
  return usePagedList(fetchAuditPage, auditKey(actor, action))
}

/** Quem do time já agiu e que ações existem, para os seletores. */
export function useAuditFilters(): { state: LoadState<AuditFilters>; reload: () => void } {
  const { state, reload } = useLoad(fetchAuditFilters, 'filtros')
  return { state, reload }
}
