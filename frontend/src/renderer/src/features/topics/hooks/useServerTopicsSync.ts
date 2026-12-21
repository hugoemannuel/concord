import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useTopicStore } from '../store/topicStore'

/**
 * Os tópicos ativos do servidor aberto: ao entrar nele, quando a conexão volta
 * e quando as permissões mudam (um canal que apareceu traz os tópicos dele).
 */
export function useServerTopicsSync(serverId: string | undefined): void {
  const phase = useConnectionStore((s) => s.ws.phase)
  useEffect(() => {
    if (serverId && phase === 'open') void useTopicStore.getState().loadServer(serverId)
  }, [serverId, phase])
  useEffect(
    () =>
      onWsEvent((event) => {
        const changed = (event.payload as { server_id?: string } | null)?.server_id
        if (serverId && event.type === 'server:permissions:invalidate' && changed === serverId) {
          void useTopicStore.getState().loadServer(serverId)
        }
      }),
    [serverId]
  )
}
