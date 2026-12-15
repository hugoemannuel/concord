import { useState } from 'react'
import { useAuditFilters, useAuditList } from '../../hooks/useAudit'
import { LoadError } from '../LoadNotice'
import { PagedResults } from '../PagedResults'
import { AuditFilterBar } from './AuditFilterBar'
import { AuditList } from './AuditList'

/** Aba Auditoria: o que o time fez no painel, da mais nova à mais velha. */
export default function AuditTab(): React.JSX.Element {
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const { state: filters, reload: reloadFilters } = useAuditFilters()
  const { list, loadMore, reload } = useAuditList(actor, action)
  return (
    <>
      <AuditFilterBar
        filters={filters.status === 'ready' ? filters.data : null}
        actor={actor}
        action={action}
        onActor={setActor}
        onAction={setAction}
      />
      {filters.status === 'error' && (
        <LoadError text="Não foi possível carregar os filtros." onRetry={reloadFilters} />
      )}
      <PagedResults
        list={list}
        empty="Nenhuma ação registrada com esses filtros."
        onRetry={reload}
        onMore={loadMore}
      >
        <AuditList entries={list.items} />
      </PagedResults>
    </>
  )
}
