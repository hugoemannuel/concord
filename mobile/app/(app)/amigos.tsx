import { useLocalSearchParams, useRouter } from 'expo-router'
import { FriendsScreen } from '../../src/features/friends/components/FriendsScreen'
import type { FriendsTab } from '../../src/features/friends/components/FriendsTabs'
import { useOpenProfile } from '../../src/features/profile/hooks/useOpenProfile'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

/** As abas que outra tela ou um aviso podem pedir. */
const TABS: Record<string, FriendsTab> = { bloqueados: 'blocked', pendentes: 'pending' }

export default function FriendsRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const openProfile = useOpenProfile()
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  return (
    <FriendsScreen
      initialTab={aba ? TABS[aba] : undefined}
      onBack={goBack}
      onOpenProfile={openProfile}
      onOpenConversation={({ id, title, type }) =>
        router.push({ pathname: '/dm/[conversationId]', params: { conversationId: id, name: title, type } })
      }
    />
  )
}
