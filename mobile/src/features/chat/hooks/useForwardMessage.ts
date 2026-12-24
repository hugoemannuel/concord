import { useEffect, useMemo, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { forwardMessage, listForwardTargets, type ForwardTargetServer } from '../api/forward'
import type { Message } from '../api/messages'
import { adultDestinations, forwardDestinations, forwardErrorMessage, type ForwardDestination } from '../lib/forwardDestinations'
import { useConversationsStore } from '../store/conversationsStore'

/** A mensagem está num canal 18+ (ou num tópico dele)? O servidor confere de novo ao encaminhar. */
function useFromAdult(channelId: string | null | undefined): boolean {
  const parentId = useTopicsStore((s) => (channelId ? s.byId[channelId]?.parent_id : undefined))
  const id = parentId ?? channelId
  return useServersStore((s) => Boolean(id) && Object.values(s.channelsByServer).some((list) => list?.some((c) => c.id === id && c.age_restricted)))
}

/** Os canais em que posso enviar, de todos os servidores; null enquanto não chegam (falhou = só as conversas). */
function useForwardServers(): ForwardTargetServer[] | null {
  const [servers, setServers] = useState<ForwardTargetServer[] | null>(null)
  useEffect(() => {
    let live = true
    void listForwardTargets()
      .catch(() => [])
      .then((list) => live && setServers(list))
    return () => {
      live = false
    }
  }, [])
  return servers
}

/** Seletor de destino do encaminhamento: as conversas e os canais em que posso enviar. */
export function useForwardMessage(message: Message) {
  const meId = useAuthStore((s) => s.user?.id)
  const conversations = useConversationsStore((s) => s.conversations)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const fromAdult = useFromAdult(message.channel_id)
  const servers = useForwardServers()
  const [sending, setSending] = useState(false)

  // Quem abriu o app direto num canal ainda não carregou as conversas.
  useEffect(() => {
    const { status, load } = useConversationsStore.getState()
    if (status === 'idle') void load()
  }, [])

  const destinations = useMemo(
    () => (fromAdult ? adultDestinations(servers ?? []) : forwardDestinations(servers ?? [], conversations, meId, nicknames)),
    [fromAdult, servers, conversations, meId, nicknames]
  )

  const send = async (destination: ForwardDestination, comment: string): Promise<boolean> => {
    if (sending) return false
    setSending(true)
    try {
      await forwardMessage(message, destination.target, comment.trim())
      showToast('Mensagem encaminhada')
      return true
    } catch (err) {
      showToast(forwardErrorMessage(err), 'error')
      return false
    } finally {
      setSending(false)
    }
  }

  return { destinations, loadingChannels: servers === null, sending, send }
}
