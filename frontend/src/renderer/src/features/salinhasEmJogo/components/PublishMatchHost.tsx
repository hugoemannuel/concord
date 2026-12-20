import { showToast } from '../../../shared/store/toastStore'
import { useServerStore } from '../../servers/store/serverStore'
import { usePublishMatchStore } from '../store/publishMatchStore'
import PublishModal from './PublishModal'

/** "Publicar partida" (menu do servidor, Home ou novidade). Fica no AppShell. */
function PublishMatchHost(): React.JSX.Element | null {
  const target = usePublishMatchStore((s) => s.target)
  const close = usePublishMatchStore((s) => s.close)
  const servers = useServerStore((s) => s.servers)
  if (!target) return null
  const list = target === 'all' ? servers : servers.filter((srv) => srv.id === target)
  if (list.length === 0) return null
  return (
    <PublishModal
      key={target}
      servers={list}
      onClose={close}
      onPublished={() => {
        close()
        showToast.success('Partida publicada. O Salinha Bot chamou o time no canal.')
      }}
    />
  )
}

export default PublishMatchHost
