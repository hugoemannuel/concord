import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useConnections } from '../../../shared/hooks/useConnections'
import { permissionsChanged } from '../lib/topicState'
import { syncServerTopics } from '../store/topicSync'

/**
 * Os tópicos ativos do servidor aberto: ao entrar nele, quando a conexão volta
 * e quando as permissões mudam (um canal que apareceu traz os tópicos dele).
 */
export function useServerTopicsSync(serverId: string | undefined): void {
  const connections = useConnections()
  useEffect(() => {
    if (serverId) void syncServerTopics(serverId)
  }, [serverId, connections])
  useEffect(
    () =>
      onWsEvent((event) => {
        if (serverId && permissionsChanged(event, serverId)) void syncServerTopics(serverId)
      }),
    [serverId]
  )
}
