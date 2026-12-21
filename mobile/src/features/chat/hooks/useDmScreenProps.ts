import { useRouter } from 'expo-router'
import { createElement, useCallback } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { GroupInfoButton } from '../../groupDm/components/GroupButtons'
import { useRemovedFromGroup } from '../../groupDm/hooks/useGroupDmLive'
import { conversationTitle } from '../lib/conversationList'
import { callController } from '../../call/lib/callRuntime'
import { useOpenProfile } from '../../profile/hooks/useOpenProfile'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useConversationsStore } from '../store/conversationsStore'
import type { ChatScreenProps } from '../components/ChatScreen'

interface DmParams {
  conversationId: string
  name?: string
  type?: string
}

/** Props do ChatScreen para uma conversa (DM 1 a 1 ou grupo): título, perfil, ligar e voltar. */
export function useDmScreenProps({ conversationId, name, type }: DmParams): ChatScreenProps {
  const router = useRouter()
  const openProfile = useOpenProfile()
  const isGroup = type === 'group'
  const back = useCallback(() => router.back(), [router])
  useRemovedFromGroup(conversationId, isGroup, back)
  const myId = useAuthStore((s) => s.user?.id)
  const summary = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId))
  // No grupo e com apelido o nome vem da lista: trocar (aqui ou no desktop) muda o título na hora.
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const peerId = summary?.other_user?.id
  const nicknamed = Boolean(peerId && nicknames[peerId])
  const title = summary && (isGroup || nicknamed) ? conversationTitle(summary, myId, nicknames) : (name ?? 'conversa')
  return {
    variant: isGroup ? 'group' : 'dm',
    id: conversationId,
    title,
    peerId: isGroup ? undefined : peerId,
    onOpenProfile: openProfile,
    onCall: () => {
      void callController.callDm({ id: conversationId, name: title })
      router.push('/chamada')
    },
    onBack: () => router.back(),
    headerTools: isGroup ? createElement(GroupInfoButton, { conversationId, onLeft: () => router.back() }) : undefined
  }
}
