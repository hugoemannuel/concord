import { useLocalSearchParams, useRouter } from 'expo-router'
import { ProfileScreen } from '../../../src/features/profile/components/ProfileScreen'
import { EffectsFocusProvider } from '../../../src/features/profile/components/EffectsFocus'

export default function ProfileRoute() {
  const router = useRouter()
  const { id, servidor } = useLocalSearchParams<{ id: string; servidor?: string }>()
  return (
    <EffectsFocusProvider>
      <ProfileScreen
        userId={id}
        serverId={servidor}
        onBack={() => router.back()}
        onOpenConversation={({ id: conversationId, title }) =>
          router.push({ pathname: '/dm/[conversationId]', params: { conversationId, name: title, type: 'dm' } })
        }
        onCalling={() => router.push('/chamada')}
      />
    </EffectsFocusProvider>
  )
}
