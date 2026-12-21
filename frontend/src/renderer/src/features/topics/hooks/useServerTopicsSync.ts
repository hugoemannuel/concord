import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { permissionsChanged } from '../lib/topicState'
import { useTopicStore } from '../store/topicStore'

/**
 * Os tópicos ativos do servidor aberto: ao entrar nele, quando a conexão volta
 * e quando as permissões mudam (um canal que apareceu traz os tópicos dele).
 */
export function useServerTopicsSync(serverId: string | undefined): void {
  const connected = useConnectionStore((s) => s.ws.phase === 'open')
  useEffect(() => {
    if (serverId) void useTopicStore.getState().loadServer(serverId)
  }, [serverId, connected])
  useEffect(
    () =>
      onWsEvent((event) => {
        if (serverId && permissionsChanged(event, serverId)) {
          void useTopicStore.getState().loadServer(serverId)
        }
      }),
    [serverId]
  )
}
