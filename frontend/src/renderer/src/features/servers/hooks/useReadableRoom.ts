import { useChannelGate } from '../../agegate/hooks/useChannelGate'
import type { GateView } from '../../agegate/lib/ageGate'
import { useTopicPlace } from '../../topics/hooks/useTopicView'
import type { TopicPlace } from '../../topics/lib/topicRoute'
import type { Channel } from '../api/channels'

export interface ReadableRoom {
  gate: GateView
  /** O canal da rota, se dá para ler o que está dentro dele. */
  readableId: string | undefined
  topicId: string | undefined
  place: TopicPlace
}

/**
 * O canal e o tópico da rota. Canal 18+ sem a idade confirmada: nada dele aparece
 * (tópicos, posts, fixadas, chat da call), só o aviso.
 */
export function useReadableRoom(
  serverId: string | undefined,
  channelId: string | undefined,
  channel: Channel | undefined
): ReadableRoom {
  const gate = useChannelGate(channel)
  const topic = useTopicPlace(serverId)
  if (gate !== 'open') return { gate, readableId: undefined, topicId: undefined, place: 'none' }
  return { gate, readableId: channelId, ...topic }
}
