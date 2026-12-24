import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { consumeLeaving } from '../lib/leaving'

const LIST_EVENTS = new Set(['conversation:create', 'conversation:update', 'conversation:remove'])

const conversationOf = (payload: unknown): string | undefined => (payload as { conversation_id?: string } | null)?.conversation_id

/**
 * Grupo criado comigo, renomeado, gente entrando ou saindo (backend: sala user:): a lista de DMs relê.
 * Conversa lida em outro aparelho: a bolinha some aqui também.
 */
export function useGroupDmLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => {
    if (!signedIn) return
    return onWsEvent((event) => {
      if (LIST_EVENTS.has(event.type)) void useConversationsStore.getState().load()
      const read = event.type === 'conversation:read' ? conversationOf(event.payload) : undefined
      if (read) useConversationsStore.getState().markRead(read)
    })
  }, [signedIn])
}

/** No grupo aberto: se me removerem, avisa e sai da tela (eu mesmo saindo não conta). */
export function useRemovedFromGroup(conversationId: string, isGroup: boolean, onRemoved: () => void): void {
  useEffect(() => {
    if (!isGroup) return
    return onWsEvent((event) => {
      if (event.type !== 'conversation:remove' || conversationOf(event.payload) !== conversationId) return
      if (consumeLeaving(conversationId)) return
      showToast('Você foi removido do grupo.')
      onRemoved()
    })
  }, [conversationId, isGroup, onRemoved])
}
