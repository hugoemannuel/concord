import { useEffect } from 'react'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { isSystemBot } from '../../music/lib/bots'
import { dmWriteAccess, type WriteAccess } from '../lib/writeAccess'
import { useConversationsStore } from '../store/conversationsStore'

/** O que dá para escrever na DM, por quem está nela: o nosso bot só avisa e pessoa bloqueada não recebe. Em grupo (ou sem conversa), tudo. */
export function useDmAccess(conversationId: string | undefined): WriteAccess {
  const peerId = useConversationsStore((s) => {
    const conversation = conversationId ? s.conversations.find((c) => c.id === conversationId) : undefined
    return conversation?.type === 'dm' ? conversation.other_user?.id : undefined
  })
  const blocked = useFriendsStore((s) => Boolean(peerId && s.blocked.some((p) => p.id === peerId)))
  const status = useFriendsStore((s) => s.status)
  useEffect(() => {
    if (peerId && status === 'idle') void useFriendsStore.getState().load()
  }, [peerId, status])
  return dmWriteAccess({ withBot: isSystemBot(peerId), blocked })
}
