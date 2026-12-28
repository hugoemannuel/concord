import { useLocalSearchParams, useRouter } from 'expo-router'
import { ProfileScreen } from '../../../src/features/profile/components/ProfileScreen'
import { EffectsFocusProvider } from '../../../src/features/profile/components/EffectsFocus'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { useSelectedServerStore } from '../../../src/features/servers/store/selectedServerStore'

export default function ProfileRoute() {
  const router = useRouter()
  const openProfile = useOpenProfile()
  const { id, servidor } = useLocalSearchParams<{ id: string; servidor?: string }>()
  return (
    <EffectsFocusProvider>
      <ProfileScreen
        userId={id}
        serverId={servidor}
        onBack={() => router.back()}
        onOpenProfile={openProfile}
        onOpenServer={(serverId) => {
          useSelectedServerStore.getState().select(serverId)
          router.dismissTo('/')
        }}
        onOpenConversation={({ id: conversationId, title }) =>
          router.push({ pathname: '/dm/[conversationId]', params: { conversationId, name: title, type: 'dm' } })
        }
        onCalling={() => router.push('/chamada')}
        onEditProfile={(serverId) => router.push({ pathname: '/configuracoes/[secao]', params: { secao: 'profiles', ...(serverId ? { servidor: serverId } : {}) } })}
      />
    </EffectsFocusProvider>
  )
}
