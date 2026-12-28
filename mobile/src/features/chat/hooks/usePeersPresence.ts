import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useActivities } from '../../activity/hooks/useActivities'
import { usePresenceStore } from '../../friends/store/presenceStore'
import type { ConversationSummary } from '../api/conversations'
import { peerIds } from '../lib/conversationList'

/** A presença e a atividade das pessoas das conversas: carrega as da lista e acompanha as mudanças. */
export function usePeersPresence(conversations: ConversationSummary[]) {
  const loadPresence = usePresenceStore((s) => s.load)
  const applyPresence = usePresenceStore((s) => s.apply)
  const peers = peerIds(conversations).join(',')
  useActivities(peers ? peers.split(',') : [])

  useEffect(() => {
    if (peers) void loadPresence(peers.split(','))
  }, [peers, loadPresence])

  useEffect(
    () =>
      onWsEvent((event) => {
        const payload = event.payload as { user_id?: string; status?: unknown; online?: unknown } | null
        if (event.type === 'presence:update' && payload) applyPresence(payload)
      }),
    [applyPresence]
  )

  return usePresenceStore((s) => s.statuses)
}
