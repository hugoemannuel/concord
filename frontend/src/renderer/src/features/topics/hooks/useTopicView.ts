import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'
import { showToast } from '../../../shared/store/toastStore'
import { useSearchStore } from '../../chat/store/searchStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { Topic } from '../api/topics'
import { topicErrorText } from '../lib/topicRules'
import {
  TOPIC_WIDE_QUERY,
  channelPath,
  isFullTopic,
  topicPath,
  topicPlace,
  type TopicPlace
} from '../lib/topicRoute'
import { useTopicStore } from '../store/topicStore'

/** O tópico da rota e onde ele aparece (coluna ao lado do canal ou no lugar dele). */
export function useTopicPlace(serverId: string | undefined): {
  topicId: string | undefined
  place: TopicPlace
} {
  const { topicId } = useParams<{ topicId: string }>()
  const [query] = useSearchParams()
  // Com a busca aberta (ela toma a coluna da direita) o tópico fica no lugar do canal.
  const wide = useMediaQuery(TOPIC_WIDE_QUERY, true)
  const searchOpen = useSearchStore((s) => s.scope?.kind === 'server' && s.scope.id === serverId)
  return { topicId, place: topicPlace({ topicId, full: isFullTopic(query), wide, searchOpen }) }
}

export interface OpenTopic {
  topic: Topic | undefined
  /** É um post: o canal dele é um fórum. */
  forum: boolean
  failed: boolean
  retry: () => void
}

/**
 * O tópico pelo id, buscando se o app ainda não o conhece (link, notificação,
 * arquivado). Sem acesso ou apagado: avisa e volta ao canal. Sem rede: devolve
 * `failed`, para a tela oferecer tentar de novo.
 */
export function useOpenTopic(topicId: string | undefined): OpenTopic {
  const { id: serverId = '', channelId = '' } = useParams<{ id: string; channelId: string }>()
  const navigate = useNavigate()
  const topic = useTopicStore((s) => (topicId ? s.byId[topicId] : undefined))
  const forum = useServerStore(
    (s) => s.channels.find((c) => c.id === topic?.parent_id)?.type === 'forum'
  )
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Um que veio só num evento pode estar sem `joined`: a resposta da API completa.
  const complete = topic?.joined !== undefined

  useEffect(() => {
    if (!topicId || complete) return
    let left = false
    setFailed(false)
    useTopicStore
      .getState()
      .load(topicId)
      .catch((err: unknown) => {
        if (left) return
        if (!(err instanceof ApiError) || err.status !== 404) return setFailed(true)
        showToast.error(topicErrorText({ code: 'topic_not_found' }, ''))
        navigate(channelPath(serverId, channelId), { replace: true })
      })
    return () => {
      left = true
    }
  }, [topicId, complete, attempt, serverId, channelId, navigate])

  // Link com o canal errado: vale o do tópico.
  const parentId = topic?.parent_id
  useEffect(() => {
    if (topic && parentId !== channelId) navigate(topicPath(topic), { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o canal não bate
  }, [parentId, channelId])

  return { topic, forum, failed: failed && !topic, retry: () => setAttempt((n) => n + 1) }
}
