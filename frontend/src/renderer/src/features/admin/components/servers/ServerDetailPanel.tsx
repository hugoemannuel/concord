import { useServerDetail } from '../../hooks/useServers'
import { DetailFailure, Loading } from '../LoadNotice'
import { ServerDetailView } from './ServerDetailView'

/** O detalhe do servidor aberto. */
export function ServerDetailPanel({ id }: { id: string }): React.JSX.Element {
  const { state, reload } = useServerDetail(id)
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') {
    return (
      <DetailFailure error={state.error} notFound="Servidor não encontrado." onRetry={reload} />
    )
  }
  return <ServerDetailView server={state.data} />
}
