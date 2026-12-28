import { useLocalSearchParams, useRouter } from 'expo-router'
import { GuestLinkScreen } from '../../../src/features/guests/components/GuestLinkScreen'
import { useGuestMedia } from '../../../src/features/guests/hooks/useGuestMedia'
import { visitPath } from '../../../src/features/guests/lib/guestVisits'
import { useSelectedServerStore } from '../../../src/features/servers/store/selectedServerStore'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

// https://<app web>/visitante/<token>: vale com ou sem conta (por isso fica em (link)).
export default function GuestLinkRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { token } = useLocalSearchParams<{ token: string }>()
  return (
    <GuestLinkScreen
      token={token ?? ''}
      media={useGuestMedia()}
      onJoined={({ kind, serverId }) => {
        if (kind === 'server') useSelectedServerStore.getState().select(serverId)
        router.replace((kind === 'visit' ? visitPath(serverId) : '/') as never)
      }}
      onClose={goBack}
      onSignIn={() => router.replace('/')}
      onCreateAccount={() => router.replace('/cadastro')}
    />
  )
}
