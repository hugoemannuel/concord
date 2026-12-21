// Eventos topic:* do WebSocket (ver o contrato em
// docs/superpowers/plans/2026-12-21-topicos-e-forum.md).
import { router } from '../../../app/router'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import type { WsHandler } from '../../chat/store/wsEvents/context'
import { handleMessageCreate } from '../../chat/store/wsEvents/messageCreate'
import { useForumPostsStore } from '../../forum/store/forumPostsStore'
import type { Topic } from '../api/topics'
import { channelPath, parseTopicPath } from '../lib/topicRoute'
import { withoutTopicCard, withoutTopicRooms, withTopicCard } from '../lib/topicRooms'
import { useTopicStore } from './topicStore'

/** Criei em outra janela: já participo, e o servidor só avisa quem entrou depois. */
const handleCreate: WsHandler = (payload, ctx, event) => {
  const topic = payload.topic as Topic | undefined
  const mine = topic?.owner_id === useAuthStore.getState().user?.id
  handleTopic(mine ? { ...payload, topic: { ...topic, joined: true } } : payload, ctx, event)
}

const handleTopic: WsHandler = (payload, ctx) => {
  const topic = payload.topic as Topic | undefined
  if (!topic?.id) return
  useTopicStore.getState().receive(topic)
  useForumPostsStore.getState().topicChanged(topic)
  ctx.set((state) => ({ messagesByRoom: withTopicCard(state.messagesByRoom, topic) }))
}

/**
 * Mensagem num tópico que não está aberto: chega a quem participa (e a quem foi
 * marcado) e segue o caminho de qualquer mensagem de canal: não lida, menção,
 * aviso e Não perturbe.
 */
const handleMessage: WsHandler = (payload, ctx, event) => {
  handleTopic(payload, ctx, event)
  if (payload.message) handleMessageCreate(payload, ctx)
}

const handleDelete: WsHandler = (payload, ctx) => {
  const topicId = payload.topic_id as string | undefined
  const serverId = payload.server_id as string
  const parentId = payload.parent_id as string
  if (!topicId) return
  const wasOpen = parseTopicPath(router.state?.location?.pathname ?? '')?.topicId === topicId
  useTopicStore.getState().forget([topicId])
  useForumPostsStore.getState().topicGone(topicId)
  ctx.set((state) => ({
    ...withoutTopicRooms(
      { ...state, messagesByRoom: withoutTopicCard(state.messagesByRoom, parentId, topicId) },
      [topicId],
      serverId
    )
  }))
  ctx.dropRoom(`channel:${topicId}`)
  if (!wasOpen) return
  void router.navigate(channelPath(serverId, parentId), { replace: true })
  showToast.info('Este tópico foi apagado.')
}

export const TOPIC_HANDLERS: Record<string, WsHandler> = {
  'topic:create': handleCreate,
  'topic:update': handleTopic,
  'topic:activity': handleTopic,
  'topic:joined': handleTopic,
  'topic:left': handleTopic,
  'topic:message': handleMessage,
  'topic:delete': handleDelete
}
