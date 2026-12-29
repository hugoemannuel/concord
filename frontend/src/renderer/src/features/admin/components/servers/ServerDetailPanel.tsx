import type { ServerRow } from '../../api/admin'
import { useServerDetail } from '../../hooks/useServers'
import { DetailFailure, Loading } from '../LoadNotice'
import { ServerActions } from './ServerActions'
import { ServerDetailView } from './ServerDetailView'

const noop = (): void => {}

/** O detalhe do servidor aberto, com ações de moderação do time. */
export function ServerDetailPanel({
  id,
  onRowPatch = noop,
  onDeleted = noop
}: {
  id: string
  onRowPatch?: (patch: Partial<ServerRow>) => void
  onDeleted?: () => void
}): React.JSX.Element {
  const { state, busy, reload } = useServerDetail(id)
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') {
    return (
      <DetailFailure error={state.error} notFound="Servidor não encontrado." onRetry={reload} />
    )
  }
  const patched = (changes: Partial<ServerRow>): void => {
    reload()
    onRowPatch(changes)
  }
  return (
    <>
      <ServerDetailView server={state.data} />
      <ServerActions server={state.data} busy={busy} onPatched={patched} onDeleted={onDeleted} />
    </>
  )
}
