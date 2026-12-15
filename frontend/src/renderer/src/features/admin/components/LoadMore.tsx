import Button from '../../../shared/ui/Button'
import type { PagedStatus } from '../lib/paging'

/** "Carregar mais" no fim da lista; falhou, diz e deixa tentar de novo. */
export function LoadMore({
  status,
  hasMore,
  onMore
}: {
  status: PagedStatus
  hasMore: boolean
  onMore: () => void
}): React.JSX.Element | null {
  if (!hasMore) return null
  return (
    <div className="flex flex-col items-center gap-1">
      {status === 'more-error' && (
        <p role="alert" className="text-ds-xs text-danger">
          Não foi possível carregar mais.
        </p>
      )}
      <Button variant="ghost" size="sm" loading={status === 'more'} onClick={onMore}>
        Carregar mais
      </Button>
    </div>
  )
}
