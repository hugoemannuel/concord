import { useRouter } from 'expo-router'
import { createElement, useState } from 'react'
import { useGoBack } from '../../../shared/hooks/useGoBack'
import { useAuthStore } from '../../auth/store/authStore'
import { GroupInfoButton } from '../../groupDm/components/GroupButtons'
import { useRemovedFromGroup } from '../../groupDm/hooks/useGroupDmLive'
import { conversationTitle } from '../lib/conversationList'
import { GroupCallBanner } from '../../call/components/GroupCallBanner'
import { useGroupCall } from '../../call/hooks/useGroupCalls'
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
  const [details, setDetails] = useState(false)
  const back = useGoBack()
  useRemovedFromGroup(conversationId, isGroup, back)
  const myId = useAuthStore((s) => s.user?.id)
  const summary = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId))
  // O nome vem da lista: renomear o grupo ou trocar o apelido (aqui ou no desktop) muda o título na hora.
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const peerId = summary?.other_user?.id
  const title = summary ? conversationTitle(summary, myId, nicknames) : (name ?? 'conversa')
  // Com uma chamada em andamento, ligar é entrar nela.
  const running = useGroupCall(isGroup ? conversationId : null)
  const callGroup = (callId = running?.callId): void => {
    void callController.joinGroup({ id: conversationId, name: title }, callId)
    router.push('/chamada')
  }
  const call = (): void => {
    if (isGroup) return callGroup()
    void callController.callDm({ id: conversationId, name: title })
    router.push('/chamada')
  }
  return {
    variant: isGroup ? 'group' : 'dm',
    id: conversationId,
    title,
    peerId: isGroup ? undefined : peerId,
    onOpenProfile: openProfile,
    onOpenDetails: isGroup ? () => setDetails(true) : undefined,
    // Bot não atende chamada.
    onCall: summary?.other_user?.is_bot ? undefined : call,
    banner: isGroup ? createElement(GroupCallBanner, { conversationId, onJoin: callGroup, onOpen: () => router.push('/chamada') }) : undefined,
    onBack: back,
    headerTools: isGroup ? createElement(GroupInfoButton, { conversationId, open: details, setOpen: setDetails, onLeft: back, onOpenProfile: openProfile }) : undefined
  }
}
