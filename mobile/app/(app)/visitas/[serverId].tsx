import { useLocalSearchParams, useRouter } from 'expo-router'
import { GuestVisitScreen } from '../../../src/features/guests/components/GuestVisitScreen'
import { useGuestMedia } from '../../../src/features/guests/hooks/useGuestMedia'
import { useSelectedServerStore } from '../../../src/features/servers/store/selectedServerStore'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

// A visita de quem tem conta (link de visitante): só a call do convite.
export default function GuestVisitRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { serverId } = useLocalSearchParams<{ serverId: string }>()
  return (
    <GuestVisitScreen
      serverId={serverId ?? ''}
      media={useGuestMedia()}
      onBack={goBack}
      onOpenServer={(id) => {
        useSelectedServerStore.getState().select(id)
        router.dismissTo('/')
      }}
      onHome={() => router.dismissTo('/')}
    />
  )
}
