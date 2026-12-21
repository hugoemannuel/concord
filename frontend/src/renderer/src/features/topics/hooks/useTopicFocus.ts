import { useEffect, useRef } from 'react'
import { focusFirst, topicFocusTargets, type TopicSpot } from '../lib/topicFocus'
import type { TopicPlace } from '../lib/topicRoute'

/** Fechar o tópico ou alternar a tela cheia pelo teclado não joga o foco para o começo da página. */
export function useTopicFocus(topicId: string | undefined, place: TopicPlace): void {
  const last = useRef<TopicSpot>({ topicId, place })
  useEffect(() => {
    const targets = topicFocusTargets(last.current, { topicId, place })
    last.current = { topicId, place }
    if (targets.length > 0) focusFirst(targets)
  }, [topicId, place])
}
