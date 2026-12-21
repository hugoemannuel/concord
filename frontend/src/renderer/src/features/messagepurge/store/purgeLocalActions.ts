import { useAuthStore } from '../../auth/store/authStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useServerStore } from '../../servers/store/serverStore'
import { channelsWithTopics } from '../../topics/store/topicStore'
import { prunePurged } from '../lib/purgeLocal'
import type { PurgeScope } from '../lib/purgeScope'

/**
 * Tira da tela de quem limpou as mensagens dela que entraram no alcance. Sem o
 * alcance (a janela foi reaberta no meio), recarrega as salas abertas.
 */
export function removePurgedFromScreen(scope: PurgeScope | null): void {
  const me = useAuthStore.getState().user?.id
  if (!scope || !me) {
    void useChatStore.getState().resyncAfterReconnect()
    return
  }
  const systemChannels = new Set(
    useServerStore.getState().channels.filter((c) => c.is_system).map((c) => c.id)
  )
  useChatStore.setState((s) => ({
    messagesByRoom: prunePurged(s.messagesByRoom, scope, {
      me,
      now: Date.now(),
      channelsByServer: channelsWithTopics(s.channelsByServer),
      systemChannels
    })
  }))
}
