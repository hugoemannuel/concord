import { callRoute } from '../lib/callUtils'
import { useCallStore } from './callStore'

/** A tela da chamada em que estou agora (canal de voz, DM ou grupo). */
export function currentCallRoute(): string | null {
  const { type, serverId, channelId, conversationId, participants } = useCallStore.getState()
  return callRoute({ type, serverId, channelId, conversationId, peerId: participants[0]?.id ?? null })
}
