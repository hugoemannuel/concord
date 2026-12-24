import { showToast } from '../../../shared/store/toastStore'
import { useServersStore } from '../../servers/store/serversStore'
import { usePublishMatchStore } from '../store/publishMatchStore'
import { PublishSheet } from './PublishSheet'

/** "Publicar partida" aberta de qualquer lugar: menu do servidor, lista de canais, painel ou novidade. */
export function PublishMatchHost() {
  const target = usePublishMatchStore((s) => s.target)
  const close = usePublishMatchStore((s) => s.close)
  const servers = useServersStore((s) => s.servers)
  if (!target) return null
  const list = target === 'all' ? servers : servers.filter((srv) => srv.id === target)
  if (list.length === 0) return null
  const published = (): void => {
    close()
    showToast('Partida publicada. O Salinha Bot chamou o time no canal.')
  }
  return <PublishSheet key={target} servers={list} onClose={close} onPublished={published} />
}
