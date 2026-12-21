import { useEffect, useState } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useNow } from '../../disappearing/hooks/useNow'
import { afterRules } from '../../boasvindas/lib/afterRules'
import { channelTitle } from '../../servers/lib/channelNames'
import { deleteTopic } from '../api/topics'
import { TOPIC_REQUESTS, topicActionItems, type TopicAction } from '../lib/topicActions'
import { topicAbilities } from '../lib/topicAbilities'
import { isArchivedNow } from '../lib/topicList'
import { topicErrorMessage } from '../lib/topicTexts'
import { useTopicsStore } from '../store/topicsStore'
import { useRoomAccess } from './useRoomAccess'

const FAILED = 'Não foi possível concluir. Tente de novo.'

/** O estado da tela do tópico: ele (buscado se não está na lista), o que eu posso, as opções e as folhas abertas. */
export function useTopicScreen(topicId: string, serverIdHint: string | undefined) {
  const meId = useAuthStore((s) => s.user?.id)
  const gone = useTopicsStore((s) => s.gone[topicId] === true)
  const known = useTopicsStore((s) => s.byId[topicId])
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const now = useNow(30_000)
  const serverId = known?.server_id ?? serverIdHint
  const { channel, topic, perms } = useRoomAccess(serverId, topicId)

  // Busca também o que já se deu por apagado: o acesso ao canal pode ter voltado.
  const unknown = !known
  useEffect(() => {
    if (!unknown) return
    const fetch = (): void => void useTopicsStore.getState().fetchTopic(topicId)
    fetch()
    return onRealtimeReconnect(fetch)
  }, [unknown, topicId])

  const can = topicAbilities(topic, meId, perms)
  const closed = topic ? isArchivedNow(topic, now) : false
  const isPost = channel?.type === 'forum'

  const run = (action: TopicAction): void => {
    if (action === 'rename' || action === 'delete') return setDialog(action)
    const request = (): void =>
      void TOPIC_REQUESTS[action](topicId)
        .then((changed) => useTopicsStore.getState().put(changed))
        .catch((err: unknown) => showToast(topicErrorMessage(err, FAILED), 'error'))
    // Seguir pede só ver o canal: a trava das regras não esconde a opção.
    if (action === 'follow' && serverId) afterRules(serverId, request)
    else request()
  }

  /** Apaga depois da confirmação; a tela troca sozinha para "apagado". */
  const confirmDelete = async (): Promise<void> => {
    try {
      await deleteTopic(topicId)
      useTopicsStore.getState().remove(topicId)
    } catch (err) {
      showToast(topicErrorMessage(err, FAILED), 'error')
    }
  }

  return {
    topic,
    gone,
    serverId,
    isPost,
    closed,
    lockedOut: can.lockedOut,
    subtitle: channel ? channelTitle(channel) : undefined,
    items: topic ? topicActionItems(topic, can, { isPost, closed }) : [],
    run,
    dialog,
    closeDialog: () => setDialog(null),
    confirmDelete
  }
}
