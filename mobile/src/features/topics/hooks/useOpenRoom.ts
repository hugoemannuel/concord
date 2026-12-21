import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { useServersStore } from '../../servers/store/serversStore'
import { channelRoute, topicRoute } from '../lib/topicRoutes'
import { useTopicsStore } from '../store/topicsStore'

/** Abre tópicos e canais a partir de qualquer lugar (cartão da mensagem, lista de canais, resultado da busca). */
export function useOpenRoom() {
  const router = useRouter()
  return useMemo(() => {
    const go = (route: { pathname: string; params: Record<string, string> }): void => router.push(route as never)
    return {
      openTopic: ({ id, name }: { id: string; name: string }): void => {
        const topic = useTopicsStore.getState().byId[id]
        go(topicRoute({ id, name, serverId: topic?.server_id, parentId: topic?.parent_id }))
      },
      /** `parentId`: a sala é um tópico desse canal (resultado da busca). */
      openChannel: (serverId: string, id: string, name: string, parentId?: string | null): void => {
        if (parentId) return go(topicRoute({ id, name, serverId, parentId }))
        const type = useServersStore.getState().channelsByServer[serverId]?.find((c) => c.id === id)?.type
        go(channelRoute({ id, name, serverId, type }))
      }
    }
  }, [router])
}
