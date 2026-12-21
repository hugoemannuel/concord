import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { AGE_GATE_EVENT } from '../../agegate/store/ageGateStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { countForumPost } from '../../forum/lib/forumUnread'
import { applyTopicEvent } from '../lib/topicEvents'
import { useTopicsStore } from '../store/topicsStore'

const loadServer = (serverId: string): void => void useTopicsStore.getState().loadServer(serverId)

/**
 * Tópicos (e a não lida dos posts novos) em dia com o app logado. Recarrega os do servidor sempre que os canais dele são recarregados (ao abrir,
 * canal criado ou apagado, permissão mudada, volta da conexão). Monte antes de useUnreadLive e useInAppNotifications:
 * eles perguntam ao store de quem o tópico é filho.
 */
export function useTopicsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => {
    if (!signedIn) return
    Object.keys(useServersStore.getState().channelsByServer).forEach(loadServer)
    const offChannels = useServersStore.subscribe((now, before) => {
      if (now.channelsByServer === before.channelsByServer) return
      Object.keys(now.channelsByServer)
        .filter((id) => now.channelsByServer[id] !== before.channelsByServer[id])
        .forEach(loadServer)
    })
    const offEvents = onWsEvent((event) => {
      applyTopicEvent(event)
      countForumPost(event)
      // Confirmar a idade (ou desfazer) abre e fecha os canais 18+ de todos os servidores.
      if (event.type === AGE_GATE_EVENT) Object.keys(useServersStore.getState().channelsByServer).forEach(loadServer)
    })
    return () => {
      offChannels()
      offEvents()
    }
  }, [signedIn])
}
