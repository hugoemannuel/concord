import { useNavigate } from 'react-router-dom'
import { showToast } from '../../../shared/store/toastStore'
import type { Message } from '../../chat/api/messages'
import { useSearchStore } from '../../chat/store/searchStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { createTopic, followTopic, leaveTopic, updateTopic, type Topic } from '../api/topics'
import type { TopicFlowDeps } from '../lib/topicFlows'
import { channelPath, topicPath } from '../lib/topicRoute'
import { useTopicDialogStore } from '../store/topicDialogStore'
import { useTopicStore } from '../store/topicStore'

/** As ações dos tópicos ligadas à API, ao store e à navegação. */
export function useTopicFlows(): TopicFlowDeps & { openTopic: (topic: Topic) => void } {
  const navigate = useNavigate()
  return {
    api: { create: createTopic, update: updateTopic, follow: followTopic, leave: leaveTopic },
    receive: (topic) => useTopicStore.getState().receive(topic),
    dialog: (dialog) => useTopicDialogStore.getState().open(dialog),
    notifications: (topic) =>
      useNotifySettingsStore
        .getState()
        .openModal({ serverId: topic.server_id, channelId: topic.id, name: topic.name }),
    goToSource: (topic) => {
      if (!topic.source_message_id) return
      navigate(channelPath(topic.server_id, topic.parent_id))
      useSearchStore.getState().requestJump(`channel:${topic.parent_id}`, topic.source_message_id)
    },
    error: showToast.error,
    openTopic: (topic) => navigate(topicPath(topic))
  }
}

/** "Criar tópico" e "Ver tópico" de uma mensagem do canal. */
export function useMessageTopic(serverId: string | undefined): (message: Message) => void {
  const navigate = useNavigate()
  return (message) => {
    const channelId = message.channel_id
    if (!serverId || !channelId) return
    if (message.topic) {
      navigate(topicPath({ server_id: serverId, parent_id: channelId, id: message.topic.id }))
      return
    }
    useTopicDialogStore.getState().open({ kind: 'create', channelId, source: message })
  }
}
