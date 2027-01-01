import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Linking } from 'react-native'
import { CallScreen } from '../../src/features/call/components/CallScreen'
import { useCallOver } from '../../src/features/call/hooks/useCallStatus'
import { useCloseWhen } from '../../src/features/call/hooks/useCloseWhen'
import { callController } from '../../src/features/call/lib/callRuntime'
import { LiveCamera } from '../../src/features/call/lib/livekitCamera'
import { LiveScreen } from '../../src/features/call/lib/livekitScreen'
import { useAuthStore } from '../../src/features/auth/store/authStore'
import { GuestVisitView } from '../../src/features/guests/components/GuestVisitView'
import { useGuestMedia } from '../../src/features/guests/hooks/useGuestMedia'
import { useCallVisit } from '../../src/features/guests/hooks/useGuestVisits'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function CallRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const meId = useAuthStore((s) => s.user?.id)
  const visit = useCallVisit()
  const guestMedia = useGuestMedia()

  // A chamada acabou (ou nunca existiu): não deixa uma tela vazia aberta.
  useCloseWhen(useCallOver())
  // Fora daqui só a miniatura continua assistindo.
  useEffect(() => () => callController.keepMainScreen(), [])

  // Visitante com conta: só o que o convite deu, sem as ações do servidor.
  if (visit) return <GuestVisitView visit={visit} media={guestMedia} onBack={goBack} />
  return (
    <CallScreen
      onBack={goBack}
      onOpenList={() => router.dismissTo('/')}
      onLeave={() => void callController.leave()}
      onOpenSettings={() => void Linking.openSettings()}
      onToggleShare={() => void callController.toggleScreenShare()}
      onWatch={(userId) => callController.watchScreen(userId)}
      onStopWatching={(userId) => callController.stopWatching(userId)}
      onFullscreen={(tipo, id) => router.push({ pathname: '/tela-cheia', params: { tipo, id } })}
      renderScreen={(userId) => <LiveScreen userId={userId} />}
      onToggleCamera={() => void callController.toggleCamera()}
      onFlipCamera={() => void callController.flipCamera()}
      renderCamera={(userId) => <LiveCamera userId={userId} mirror={userId === meId} />}
    />
  )
}
