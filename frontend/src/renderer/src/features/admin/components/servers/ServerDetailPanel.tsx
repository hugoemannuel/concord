import { useServerDetail } from '../../hooks/useServers'
import { LoadError, Loading } from '../LoadNotice'
import { ServerDetailView } from './ServerDetailView'

/** O detalhe do servidor aberto. */
export function ServerDetailPanel({ id }: { id: string }): React.JSX.Element {
  const { state, reload } = useServerDetail(id)
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') return <LoadError onRetry={reload} />
  return <ServerDetailView server={state.data} />
}
