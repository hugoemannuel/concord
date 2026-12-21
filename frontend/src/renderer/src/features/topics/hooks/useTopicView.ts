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

/** Cabe um tópico ao lado do canal agora? Precisa de largura e da coluna livre (a busca a ocupa). */
export function useRoomBeside(serverId: string | undefined): boolean {
  const wide = useMediaQuery(TOPIC_WIDE_QUERY, true)
  const searchOpen = useSearchStore((s) => s.scope?.kind === 'server' && s.scope.id === serverId)
  return wide && !searchOpen
}

/** O tópico da rota e onde ele aparece (coluna ao lado do canal ou no lugar dele). */
export function useTopicPlace(serverId: string | undefined): {
  topicId: string | undefined
  place: TopicPlace
} {
  const { topicId } = useParams<{ topicId: string }>()
  const [query] = useSearchParams()
  const beside = useRoomBeside(serverId)
  return { topicId, place: topicPlace({ topicId, full: isFullTopic(query), beside }) }
}

/** Apagado ou sem acesso (o servidor responde igual); o resto é rede, e dá para tentar de novo. */
const isGone = (err: unknown): boolean => err instanceof ApiError && err.status === 404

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
  /** O tópico que não deu para buscar (outro na rota não herda o erro). */
  const [failedId, setFailedId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  // Um que veio só num evento pode estar sem `joined`: a resposta da API completa.
  const complete = topic?.joined !== undefined

  useEffect(() => {
    if (!topicId || complete) return
    let left = false
    useTopicStore
      .getState()
      .load(topicId)
      .catch((err: unknown) => {
        if (left) return
        if (!isGone(err)) return setFailedId(topicId)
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
    if (!parentId || parentId === channelId) return
    navigate(topicPath({ server_id: serverId, parent_id: parentId, id: topicId ?? '' }), { replace: true })
  }, [parentId, channelId, serverId, topicId, navigate])

  const retry = (): void => {
    setFailedId(null)
    setAttempt((n) => n + 1)
  }
  return { topic, forum, failed: !topic && failedId !== null && failedId === topicId, retry }
}
